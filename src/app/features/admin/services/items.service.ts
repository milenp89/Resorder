import {
	Injectable,
	inject,
	signal,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import { toSignal, toObservable } from "@angular/core/rxjs-interop";
import {
	Firestore,
	collection,
	collectionData,
	doc,
	query,
	orderBy,
	limit,
	startAt,
	endAt,
} from "@angular/fire/firestore";
import {
	writeBatch,
	runTransaction,
	getDoc,
	updateDoc,
	deleteDoc,
	serverTimestamp,
	DocumentReference,
	CollectionReference,
} from "firebase/firestore";
import { Auth, authState } from "@angular/fire/auth";
import { Item, User } from "@shared/models/index.models";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { NotificationService } from "@core/services/notification.service";
import { AuthService } from "@core/services/auth.service";
import { LoggingService } from "@core/services/logging.service";
import {
	Observable,
	switchMap,
	debounceTime,
	distinctUntilChanged,
	map,
} from "rxjs";

@Injectable({ providedIn: "root" })
export class ItemsService {
	private firestore = inject(Firestore);
	private auth = inject(Auth);
	private photosProcessingService = inject(PhotosProcessingService);
	private notificationService = inject(NotificationService);
	private injector = inject(Injector);
	private authService = inject(AuthService);
	private loggingService = inject(LoggingService);

	// Optional: reactive auth state using signals
	private authUser = toSignal(authState(this.auth), { initialValue: null });

	// Optional: signal-based search text for general items
	private generalItemsSearchText = signal<string>("");

	// Signal-based general items results (keeps latest query results in a signal)
	generalItemsByName = toSignal(
		toObservable(this.generalItemsSearchText).pipe(
			debounceTime(300),
			distinctUntilChanged(),
			switchMap((startText) => {
				const endText = startText + "\uf8ff";
				return runInInjectionContext(this.injector, () => {
					const colRef = collection(this.firestore, "generalItems");
					const q = query(
						colRef,
						orderBy("name"),
						startAt(startText),
						endAt(endText),
						limit(10),
					);
					// idField adds the document id to the returned objects
					return collectionData(q, { idField: "id" }) as Observable<
						Item[]
					>;
				});
			}),
		),
		{ initialValue: [] as Item[] },
	);

	// Imperative setter for the search signal
	setGeneralItemsSearch(text: string) {
		this.generalItemsSearchText.set(text);
	}

	// If you need an Observable version of general items by name (similar to your old method)
	getGeneralItems$(startText$: Observable<string>): Observable<Item[]> {
		return startText$.pipe(
			debounceTime(300),
			distinctUntilChanged(),
			switchMap((startText) => {
				return runInInjectionContext(this.injector, () => {
					const endText = startText + "\uf8ff";
					const colRef = collection(this.firestore, "generalItems");
					const q = query(
						colRef,
						orderBy("name"),
						startAt(startText),
						endAt(endText),
						limit(10),
					);
					return collectionData(q, { idField: "id" }) as Observable<
						Item[]
					>;
				});
			}),
		);
	}

	// List items in any collection, ordered by "default" desc (returns Observable)
	getItems(collectionPath = "generalItems"): Observable<any[]> {
		return runInInjectionContext(this.injector, () => {
			const colRef = collection(this.firestore, collectionPath);
			const q = query(colRef, orderBy("default", "desc"));
			return collectionData(q, { idField: "id" }) as Observable<any[]>;
		});
	}

	// One-time get of a single item
	async getItem(
		uId: string,
		docId: string,
		collectionPath = "generalItems",
	): Promise<Item | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const docRef = doc(
					this.firestore,
					`${collectionPath}/${docId}`,
				);
				const snap = await getDoc(docRef);
				return snap.exists() ? (snap.data() as Item) : null;
			} catch (error) {
				this.loggingService.error(
					`getItem failed. User with UID <${uId}> is trying to access <${location.href}> or docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			}
		});
	}

	// Create item with image upload support
	async createItem(
		uId: string,
		itemData: Item,
		collectionPath = "generalItems",
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const requestorUserRole: string | null =
				this.authService.currentUser()?.role ?? null;

			// Optional: use auth signal for role (replace with your custom claims or store roles in DB)
			// const authUser = this.authUser();
			// const requestorUserRole = await this.loadRoleFromClaimsOrDb(authUser);

			if (
				requestorUserRole &&
				requestorUserRole !== "owner" &&
				requestorUserRole !== "admin"
			) {
				this.loggingService.error(
					`Item not created as the User Role is not sufficient`,
				);
				return false;
			}

			const colRef = collection(
				this.firestore,
				collectionPath,
			) as CollectionReference<Item>;
			const itemRef = doc(colRef); // auto-generated ID
			const itemId = itemRef.id;

			const timestamps = {
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			let dataWithTimestamp: Item & {
				imageUrl: string | null;
				parentItemRef?: DocumentReference | null;
			} = {
				...itemData,
				imageUrl: null,
				...timestamps,
			};

			if (collectionPath !== "generalItems") {
				const parentId = itemData.parentItemId;
				const parentRef = parentId
					? doc(this.firestore, `generalItems/${parentId}`)
					: null;
				dataWithTimestamp = {
					...dataWithTimestamp,
					parentItemRef: parentRef,
				};
			}

			const batch = writeBatch(this.firestore);
			batch.set(itemRef, dataWithTimestamp);

			try {
				await batch.commit();

				// Handle image upload if provided and it's a blob URL
				if (
					itemData.imageUrl &&
					itemData.imageUrl.startsWith("blob:")
				) {
					const filePathAndName =
						collectionPath === "generalItems"
							? `images/generalItemsPhotos/${itemId}`
							: `images/restaurantItemsPhotos/${collectionPath.split("/")[1]}/${itemId}`;

					const imageBlob = await fetch(itemData.imageUrl).then((r) =>
						r.blob(),
					);
					const uploadedUrl =
						await this.photosProcessingService.uploadPicture(
							imageBlob,
							filePathAndName,
						);

					if (uploadedUrl) {
						await runInInjectionContext(this.injector, () =>
							updateDoc(itemRef, {
								imageUrl: uploadedUrl,
								updatedAt: serverTimestamp(),
							}),
						);
					} else {
						this.notificationService.warn(
							"Снимката на артикула не е добавена",
						);
						if (Object.keys(itemData).length === 0) return false;
					}
				}

				return true;
			} catch (error) {
				this.loggingService.error(
					`Item not created. User with UID <${uId}> is trying to create new Item with docId <${itemId}>. The error received is:`,
					error,
				);
				// Attempt cleanup of uploaded image if you changed your upload flow to happen before write
				// await this.photosProcessingService.deletePicture(`images/${collectionPath}Images/${itemId}`);
				return false;
			}
		});
	}

	// Update item with sortable ingredients/categories and image replacement
	async updateItem(
		uId: string,
		itemId: string,
		itemData: Item,
		collectionPath = "generalItems",
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			// Normalize and flatten arrays to avoid nested arrays in Firestore
			const normalizeStringsArray = (
				val: unknown,
			): string[] | undefined => {
				if (val == null) return undefined;
				const arrUnknown: unknown[] = Array.isArray(val)
					? (val as unknown[])
					: [val];
				const flattened: unknown[] =
					this.flattenDeep<unknown>(arrUnknown);
				const strings: string[] = flattened
					.filter((v: unknown): v is string => typeof v === "string")
					.map((s: string) => s.trim())
					.filter((s: string) => s.length > 0);

				const uniqueSorted: string[] = Array.from(
					new Set(strings),
				).sort((a: string, b: string) => a.localeCompare(b));
				return uniqueSorted;
			};

			if ("ingredients" in itemData) {
				itemData.ingredients = normalizeStringsArray(
					itemData.ingredients,
				) as any;
			}
			if ("categories" in itemData) {
				itemData.categories = normalizeStringsArray(
					itemData.categories,
				) as any;
			}

			const timestamps = { updatedAt: serverTimestamp() };
			const updates: Partial<Item> & {
				updatedAt: ReturnType<typeof serverTimestamp>;
			} = { ...itemData, ...timestamps };

			// Remove transient or invalid fields; Firestore disallows undefined and nested arrays
			delete (updates as any).doc;
			Object.keys(updates).forEach((k: string) => {
				const v: unknown = (updates as any)[k];
				if (v === undefined) {
					delete (updates as any)[k];
				} else if (Array.isArray(v)) {
					const flat = this.flattenDeep<unknown>(
						v as unknown[],
					).filter((x: unknown) => x !== undefined);
					(updates as any)[k] = flat;
				}
			});

			// Handle image replacement if the imageUrl is a blob
			let uploadedUrl: string | null = null;
			let uploadedPath: string | null = null;

			if (
				typeof itemData.imageUrl === "string" &&
				itemData.imageUrl.startsWith("blob:")
			) {
				const imageBlob = await fetch(itemData.imageUrl).then((r) =>
					r.blob(),
				);

				uploadedPath =
					collectionPath === "generalItems"
						? `images/generalItemsPhotos/${itemId}`
						: `images/restaurantItemsPhotos/${collectionPath.split("/")[1]}/${itemId}`;

				uploadedUrl = await this.photosProcessingService.uploadPicture(
					imageBlob,
					uploadedPath,
				);

				if (uploadedUrl) {
					(updates as any).imageUrl = uploadedUrl;
				} else {
					delete (updates as any).imageUrl;
					this.notificationService.warn(
						"Снимката на артикула не е добавена",
					);
					if (Object.keys(itemData).length === 0) return false;
				}
			}

			const docRef = doc(this.firestore, `${collectionPath}/${itemId}`);

			try {
				const existed = await this.getItem(uId, itemId, collectionPath);
				if (!existed) return false;

				await runInInjectionContext(this.injector, () =>
					updateDoc(docRef, updates as any),
				);
				return true;
			} catch (error) {
				this.loggingService.error(
					`User with UID <${uId}> is trying to update Item with docId <${itemId}>. The error received is:`,
					error,
				);
				// Cleanup newly uploaded image only if this call uploaded one
				if (uploadedPath && uploadedUrl) {
					await this.photosProcessingService.deletePicture(
						uploadedPath,
					);
				}
				return false;
			}
		});
	}
	// Delete item and its image
	async deleteItem(
		itemId: string,
		collectionPath = "generalItems",
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const existed = await this.getItem(
				uId ?? "",
				itemId,
				collectionPath,
			).catch((error) => {
				this.loggingService.error(
					`Item details not gathered. User with UID <${uId}> is trying to delete Item with docId <${itemId}>. The error received is:`,
					error,
				);
				return false;
			});
			if (!existed) return false;

			const docRef = doc(this.firestore, `${collectionPath}/${itemId}`);

			try {
				await deleteDoc(docRef);

				const filePathAndName =
					collectionPath === "generalItems"
						? `images/generalItemsPhotos/${itemId}`
						: `images/restaurantItemsPhotos/${collectionPath.split("/")[1]}/${itemId}`;

				await this.photosProcessingService.deletePicture(
					filePathAndName,
				);
				return true;
			} catch (error) {
				this.loggingService.error(
					`User with UID <${uId}> is trying to delete Item with docId <${itemId}>. The error received is:`,
					error,
				);
				return false;
			}
		});
	}

	// Adjust price
	async adjustItemPrice(
		uId: string,
		itemId: string,
		price: number,
		collectionPath = "generalItems",
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const docRef = doc(
					this.firestore,
					`${collectionPath}/${itemId}`,
				);
				await updateDoc(docRef, {
					price,
					updatedAt: serverTimestamp(),
				});
				return true;
			} catch (error) {
				this.loggingService.error(
					`User ${uId} tried to update item with ID <${itemId}. Error adjusting the Item Price:`,
					error,
				);
				return false;
			}
		});
	}

	// Adjust quantity with transaction (non-negative)
	async adjustItemQuantity(
		uId: string,
		itemId: string,
		quantityAdjustment: number,
		collectionPath = "generalItems",
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const docRef = doc(this.firestore, `${collectionPath}/${itemId}`);
			try {
				await runTransaction(this.firestore, async (tx) => {
					const snap = await tx.get(docRef);
					const current =
						(snap.exists() ? (snap.data() as any).quantity : 0) ||
						0;
					const newQuantity = Math.max(
						0,
						current + quantityAdjustment,
					);
					tx.update(docRef, {
						quantity: newQuantity,
						updatedAt: serverTimestamp(),
					});
				});
				return true;
			} catch (error) {
				this.loggingService.error(
					`User ${uId} tried to update item with ID <${itemId}. Error adjusting the Item Quantity with "${quantityAdjustment}:`,
					error,
				);
				return false;
			}
		});
	}

	private flattenDeep<T>(input: unknown[]): T[] {
		const out: T[] = [];
		const stack: unknown[] = [...input];
		while (stack.length) {
			const next = stack.pop();
			if (Array.isArray(next)) {
				stack.push(...next);
			} else {
				out.push(next as T);
			}
		}
		return out.reverse();
	}
}
