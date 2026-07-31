import {
	Injectable,
	inject,
	Injector,
	runInInjectionContext,
	computed,
} from "@angular/core";
import {
	Firestore,
	doc,
	collection,
	getDoc,
	getDocs,
	collectionData,
	query,
	orderBy,
	limit,
	writeBatch,
	updateDoc,
} from "@angular/fire/firestore";
import { serverTimestamp, WriteBatch } from "firebase/firestore";
import { Observable, of } from "rxjs";

import { Auth } from "@angular/fire/auth";
import { toSignal } from "@angular/core/rxjs-interop";
import { authState } from "@angular/fire/auth";

import { Address } from "@shared/models/address.model";

type AddressWithId = Address & { id: string };

@Injectable({ providedIn: "root" })
export class ProfileAddressesService {
	// Firestore (modular) injection
	private readonly afs = inject(Firestore);

	// Auth as a signal (optional convenience)
	private readonly auth = inject(Auth);
	private readonly user = toSignal(authState(this.auth), {
		initialValue: null,
	});
	private readonly userId = computed(() => this.user()?.uid ?? null);

	// Injector for runInInjectionContext
	private readonly injector = inject(Injector);

	// Helpers to build refs
	private userDocRef = (uid: string) => doc(this.afs, "users", uid);
	private addressesColRef = (uid: string) =>
		collection(this.afs, "users", uid, "userAddresses");
	private addressDocRef = (uid: string, id: string) =>
		doc(this.afs, "users", uid, "userAddresses", id);

	// Get a single address document
	async getAddress(uId: string, docId: string): Promise<Address | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const snap = await getDoc(this.addressDocRef(uId, docId));
				return snap.exists() ? (snap.data() as Address) : null;
			} catch (error) {
				console.error(
					`User <${uId}> accessing <${location.href}> failed to get address <${docId}>:`,
					error,
				);
				return null;
			}
		});
	}

	// Stream all addresses for a user (ordered by "default" desc)
	getAddresses(uId: string): Observable<AddressWithId[]> {
		return runInInjectionContext(this.injector, () => {
			const q = query(
				this.addressesColRef(uId),
				orderBy("default", "desc"),
			);
			return collectionData(q, { idField: "id" }) as Observable<
				AddressWithId[]
			>;
		});
	}

	// Optional convenience: addresses for the currently authenticated user (empty array if no user)
	getAddressesForCurrentUser(): Observable<AddressWithId[]> {
		const uid = this.userId();
		return uid ? this.getAddresses(uid) : of([]);
	}

	// Create a new address; if the user has no default yet, set the new one as default
	async createAddress(uId: string, addressData: Address): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const defaultAddress = await this.getDefaultAddress(uId);
			const setAsDefault = !defaultAddress;

			const dataWithTimestamp = {
				...addressData,
				updatedAt: serverTimestamp(),
				createdAt: serverTimestamp(),
				default: setAsDefault,
			};

			const batch = writeBatch(this.afs);
			// Generate an auto-id
			const colRef = this.addressesColRef(uId);
			const newRef = doc(colRef);
			const docId = newRef.id;

			batch.set(newRef, dataWithTimestamp);

			if (setAsDefault) {
				const userRef = this.userDocRef(uId);
				batch.update(userRef, {
					defaultAddress: docId,
					updatedAt: serverTimestamp(),
				});
			}

			try {
				await batch.commit();
				return true;
			} catch (error) {
				console.error(
					`Address not created. User <${uId}> tried to create new Address <${docId}>:`,
					error,
				);
				return false;
			}
		});
	}

	// Update an existing address
	async updateAddress(
		uId: string,
		docId: string,
		addressData: Address,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const dataWithTimestamp = {
				...addressData,
				updatedAt: serverTimestamp(),
			};

			try {
				await updateDoc(
					this.addressDocRef(uId, docId),
					dataWithTimestamp as any,
				);
				return true;
			} catch (error) {
				console.error(
					`User <${uId}> failed to update Address <${docId}>:`,
					error,
				);
				return false;
			}
		});
	}

	// Delete an address, handling default address reassignment logic
	async deleteAddress(uId: string, docId: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const deletedAddressData = await this.getAddress(uId, docId);
			const isDeletedAddressDefault = Boolean(
				deletedAddressData?.default,
			);

			let batch = writeBatch(this.afs);

			if (isDeletedAddressDefault) {
				// Pick the next most recently created address as the new default (if available)
				const latestTwo = await getDocs(
					query(
						this.addressesColRef(uId),
						orderBy("createdAt", "desc"),
						limit(2),
					),
				);

				if (latestTwo.size === 2) {
					const first =
						latestTwo.docs[0].id !== docId
							? latestTwo.docs[0]
							: latestTwo.docs[1];
					const maybeBatch = await this.setDefaultAddress(
						uId,
						first.id,
						true,
					);
					if (maybeBatch !== false) {
						batch = maybeBatch as WriteBatch;
					}
				} else {
					// Clear defaultAddress on the user if there’s no other address to promote
					const userRef = this.userDocRef(uId);
					batch.update(userRef, {
						defaultAddress: "",
						updatedAt: serverTimestamp(),
					});
				}
			}

			// Finally, delete the address itself
			batch.delete(this.addressDocRef(uId, docId));

			try {
				await batch.commit();
				return true;
			} catch (error) {
				console.error(
					`User <${uId}> failed to delete Address <${docId}>:`,
					error,
				);
				return false;
			}
		});
	}

	// Read the current default address id from the user document
	async getDefaultAddress(uId: string): Promise<string | null> {
		return runInInjectionContext(this.injector, async () => {
			const snap = await getDoc(this.userDocRef(uId));
			const data = snap.data() as any | undefined;
			return data?.defaultAddress ?? null;
		});
	}

	// Set a new default address; when isDelete=true, return an uncommitted batch to compose with the delete batch
	async setDefaultAddress(
		uId: string,
		docId: string,
		isDelete = false,
	): Promise<boolean | WriteBatch> {
		return runInInjectionContext(this.injector, async () => {
			const batch = writeBatch(this.afs);

			let idPrevious: string | null;
			try {
				idPrevious = await this.getDefaultAddress(uId);
			} catch (error) {
				console.error(
					`Failed on getDefaultAddress for user <${uId}> while setting default <${docId}>:`,
					error,
				);
				return false;
			}

			if (!idPrevious) {
				return false;
			}

			// Clear old default
			batch.update(this.addressDocRef(uId, idPrevious), {
				default: false,
				updatedAt: serverTimestamp(),
			});

			// Update user’s defaultAddress
			batch.update(this.userDocRef(uId), {
				defaultAddress: docId,
				updatedAt: serverTimestamp(),
			});

			// Set new default on the new address
			batch.update(this.addressDocRef(uId, docId), {
				default: true,
				updatedAt: serverTimestamp(),
			});

			if (isDelete) {
				// Hand back the batch so the caller can add more ops (e.g., delete)
				return batch;
			}

			try {
				await batch.commit();
				return true;
			} catch (error) {
				console.error(
					`Failed to commit setDefaultAddress for user <${uId}> with address <${docId}>:`,
					error,
				);
				return false;
			}
		});
	}
}
