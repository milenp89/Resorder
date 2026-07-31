// profile-personal-details.service.ts

import {
	Injectable,
	Injector,
	Signal,
	inject,
	runInInjectionContext,
	signal,
} from "@angular/core";
import { Router } from "@angular/router";
import { Auth } from "@angular/fire/auth";
import {
	Firestore,
	doc,
	getDoc,
	updateDoc,
	docData,
	writeBatch,
	collection,
	getDocs,
	serverTimestamp,
	query,
	where,
	limit,
} from "@angular/fire/firestore";
import { Observable, of } from "rxjs";
import {
	User,
	UserApplicationRoles,
	UserForm,
	ResponseObject,
	Country,
} from "@shared/models/index.models";
import countriesJson from "@assets/countries.json";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { AuthService } from "@core/services/auth.service";
import { LoggingService } from "@core/services/logging.service";

@Injectable({
	providedIn: "root",
})
export class ProfilePersonalDetailsService {
	readonly countries: Signal<Country[]> = signal(countriesJson as Country[]);

	// AngularFire services via DI
	private readonly firestore = inject(Firestore);
	private readonly auth = inject(Auth);
	private readonly injector = inject(Injector);

	// Other services
	private readonly router = inject(Router);
	private readonly photosProcessingService = inject(PhotosProcessingService);
	private readonly authService = inject(AuthService);
	private readonly loggingService = inject(LoggingService);

	constructor() {}

	async getProfile(uId: string): Promise<User | null> {
		if (!uId) return null;
		return runInInjectionContext(this.injector, async () => {
			try {
				const userDocRef = doc(this.firestore, "users", uId);
				const docSnap = await getDoc(userDocRef);
				return docSnap.exists() ? (docSnap.data() as User) : null;
			} catch (error) {
				this.loggingService.error(
					`getProfile() failed for UID <${uId}> at <${location.href}>:`,
					error,
				);
				return null;
			}
		});
	}

	getProfileLive(uId: string): Observable<User | null> {
		if (!uId) {
			return of(null);
		}
		return runInInjectionContext(this.injector, () => {
			const userDocRef = doc(this.firestore, "users", uId);
			return docData(userDocRef, {
				idField: "uid",
			}) as unknown as Observable<User>;
		});
	}

	async updateProfile(
		profileData_toUpdate: Partial<UserForm>,
		profileData_full: UserForm,
		userId: string,
		massUpdate: boolean = false,
	): Promise<ResponseObject> {
		return runInInjectionContext(this.injector, async () => {
			const batch = writeBatch(this.firestore);
			let oldRole: string | null = null;
			const userId_admin =
				this.authService.userId() || this.auth.currentUser?.uid;

			if (userId_admin !== userId && profileData_toUpdate.role) {
				const userProfile = await this.getProfile(userId);
				if (!userProfile) {
					return {
						errorMessage:
							"Смяната на ролята е неуспешна: потребителят не е намерен.",
					};
				}
				oldRole = userProfile.role;
				const appRoleDocRef = doc(
					this.firestore,
					"applicationRoles",
					userId,
				);
				const appRoleData: UserApplicationRoles = {
					role: profileData_toUpdate.role,
					uid: userId,
					email: userProfile.email,
					updatedAt: serverTimestamp(),
				};
				if (profileData_toUpdate.role === "user") {
					batch.delete(appRoleDocRef);
				} else {
					if (userProfile.role === "user") {
						appRoleData.createdAt = serverTimestamp();
					}
					batch.set(appRoleDocRef, appRoleData, { merge: true });
				}
			}

			const dataAdjusted = {
				...profileData_toUpdate,
				updatedAt: serverTimestamp(),
			};
			const userDocRef = doc(this.firestore, "users", userId);
			batch.update(userDocRef, dataAdjusted);

			try {
				await batch.commit();
				if (userId_admin === userId) {
					const userData = await this.getProfile(userId);
					if (userData) {
						localStorage.setItem("user", JSON.stringify(userData));
					}
				}
				if (!massUpdate) {
					let message = `Профилът на ${profileData_full.email} е обновен.`;
					if (oldRole) {
						message += ` Ролята беше обновена от ${oldRole} на ${profileData_toUpdate.role}.`;
					}
					return { message };
				}
				return {};
			} catch (error) {
				this.loggingService.error(
					`User update failed for UID <${userId}>:`,
					error,
				);
				return {
					errorMessage: `Профилът на ${profileData_full.email} не е обновен.`,
				};
			}
		});
	}

	update_userAttachedPhotoURL(
		userAttachedPhotoURL: string,
		userId?: string,
	): Promise<boolean> {
		const resolvedUserId =
			userId || this.authService.userId() || this.auth.currentUser?.uid;
		if (!resolvedUserId) return Promise.resolve(false);

		return runInInjectionContext(this.injector, async () => {
			const userDocRef = doc(this.firestore, "users", resolvedUserId);
			return updateDoc(userDocRef, { userAttachedPhotoURL })
				.then(() => true)
				.catch((error) => {
					this.loggingService.error(
						`Profile image URL update failed for UID <${resolvedUserId}>:`,
						error,
					);
					return false;
				});
		});
	}

	/**
	 * Deletes a user's profile after verifying they do not own any critical resources.
	 * @param userId The ID of the user to delete.
	 * @returns A ResponseObject indicating success or failure.
	 */
	async deleteUserProfile(userId: string): Promise<ResponseObject> {
		return runInInjectionContext(this.injector, async () => {
			// 1. Perform the quick, cheap check first.
			const isOwner = await this.isUserResourceOwner(userId);

			// 2. If they are an owner, then perform the second, more expensive operation.
			if (isOwner) {
				const ownedResources = await this.getOwnedResourcesList(userId);
				const baseMessage =
					"Потребителят не може да бъде изтрит, защото е собственик на следните ресурси:";
				// const baseMessage =
				("Потребителят не може да бъде изтрит, защото е собственик на ресурси.");
				const resourceList = ownedResources.join("\n");

				return {
					// errorMessage: baseMessage,

					errorMessage: `${baseMessage}\n\n${resourceList}\n\nМоля, първо прехвърлете собствеността.`,
				};
			}

			// 3. If they are not an owner, proceed directly to deletion.
			try {
				const batch = writeBatch(this.firestore);
				const userDocRef = doc(this.firestore, "users", userId);
				const appRoleDocRef = doc(
					this.firestore,
					"applicationRoles",
					userId,
				);
				const addressesColRef = collection(
					this.firestore,
					"users",
					userId,
					"userAddresses",
				);

				const addressesSnapshot = await getDocs(addressesColRef);
				addressesSnapshot.forEach((d) => batch.delete(d.ref));

				batch.delete(userDocRef);
				batch.delete(appRoleDocRef);

				await batch.commit();

				await this.photosProcessingService.deletePicture(
					`images/profilePhotos/${userId}`,
				);

				const requesterUserId =
					this.authService.userId() || this.auth.currentUser?.uid;
				if (userId === requesterUserId) {
					await this.deleteUserAuth(); // Self-deletion
				}

				return { message: "Потребителският профил е изтрит успешно." };
			} catch (error) {
				this.loggingService.error(
					"Error while deleting the user profile:",
					error,
				);
				return {
					errorMessage:
						"Възникна грешка при изтриването на потребителския профил.",
				};
			}
		});
	}

	/**
	 * NEW: Transfers ownership of all associated companies and restaurants from one user to another.
	 * @param currentOwnerId The UID of the current owner.
	 * @param newOwnerId The UID of the user to become the new owner.
	 * @returns A ResponseObject indicating success or failure.
	 */
	async transferOwnership(
		currentOwnerId: string,
		newOwnerId: string,
	): Promise<ResponseObject> {
		return runInInjectionContext(this.injector, async () => {
			if (currentOwnerId === newOwnerId) {
				return {
					errorMessage:
						"Новият собственик не може да бъде същият като настоящия.",
				};
			}

			// Validate both users exist
			const [currentOwner, newOwner] = await Promise.all([
				this.getProfile(currentOwnerId),
				this.getProfile(newOwnerId),
			]);

			if (!currentOwner) {
				return {
					errorMessage:
						"Настоящият потребител-собственик не е намерен.",
				};
			}
			if (!newOwner) {
				return {
					errorMessage: "Новият потребител-собственик не е намерен.",
				};
			}

			const batch = writeBatch(this.firestore);
			const newOwnerRef = doc(this.firestore, "users", newOwner.uid);

			try {
				// Query and update companies owned by the current user
				const companiesRef = collection(this.firestore, "companies");
				const qCompanies = query(
					companiesRef,
					where("ownerUID", "==", currentOwnerId),
				);
				const companyDocs = await runInInjectionContext(
					this.injector,
					() => getDocs(qCompanies),
				);
				companyDocs.forEach((d) => {
					batch.update(d.ref, {
						ownerUID: newOwner.uid,
						ownerEmail: newOwner.email,
						ownerRef: newOwnerRef,
					});
				});

				// Query and update restaurants owned by the current user
				const restaurantsRef = collection(
					this.firestore,
					"restaurants",
				);
				const qRestaurants = query(
					restaurantsRef,
					where("ownerUID", "==", currentOwnerId),
				);
				const restaurantDocs = await runInInjectionContext(
					this.injector,
					() => getDocs(qRestaurants),
				);
				restaurantDocs.forEach((d) => {
					batch.update(d.ref, {
						ownerUID: newOwner.uid,
						ownerEmail: newOwner.email,
						ownerRef: newOwnerRef,
					});
				});

				await batch.commit();

				const updatedCount = companyDocs.size + restaurantDocs.size;
				if (updatedCount > 0) {
					return {
						message: `Собствеността на ${updatedCount} ресурса е прехвърлена успешно към ${newOwner.email}.`,
					};
				} else {
					return { message: "Няма намерени ресурси за прехвърляне." };
				}
			} catch (error) {
				this.loggingService.error(
					`Ownership transfer failed from ${currentOwnerId} to ${newOwnerId}:`,
					error,
				);
				return {
					errorMessage:
						"Възникна грешка при прехвърлянето на собствеността.",
				};
			}
		});
	}

	/**
	 * NEW (private): Checks if a user is the owner of any company or restaurant.
	 * @param userId The user's ID.
	 * @returns True if the user is an owner, otherwise false.
	 */
	private async isUserResourceOwner(userId: string): Promise<boolean> {
		// Check companies collection
		const companiesRef = collection(this.firestore, "companies");
		const qCompanies = query(
			companiesRef,
			where("ownerUID", "==", userId),
			limit(1),
		);
		const companySnap = await getDocs(qCompanies);
		if (!companySnap.empty) {
			return true; // User is an owner of at least one company
		}

		// Check restaurants collection
		const restaurantsRef = collection(this.firestore, "restaurants");
		const qRestaurants = query(
			restaurantsRef,
			where("ownerUID", "==", userId),
			limit(1),
		);
		const restaurantSnap = await getDocs(qRestaurants);
		if (!restaurantSnap.empty) {
			return true; // User is an owner of at least one restaurant
		}

		return false; // User is not an owner of any resources
	}

	private async getOwnedResourcesList(userId: string): Promise<string[]> {
		const ownedResources: string[] = [];
		const resourceLimit = 50; // Match the limit in your security rules

		// Define queries for both collections
		const companiesRef = collection(this.firestore, "companies");
		const qCompanies = query(
			companiesRef,
			where("ownerUID", "==", userId),
			limit(resourceLimit), // *** ADDED LIMIT ***
		);

		const restaurantsRef = collection(this.firestore, "restaurants");
		const qRestaurants = query(
			restaurantsRef,
			where("ownerUID", "==", userId),
			limit(resourceLimit), // *** ADDED LIMIT ***
		);

		// Run both queries in parallel
		const [companySnap, restaurantSnap] = await Promise.all([
			getDocs(qCompanies),
			getDocs(qRestaurants),
		]);

		// Collect the names of all owned companies
		companySnap.forEach((doc) => {
			ownedResources.push(`Компания: '${doc.data()["name"] ?? doc.id}'`);
		});

		// Collect the names of all owned restaurants
		restaurantSnap.forEach((doc) => {
			ownedResources.push(`Ресторант: '${doc.data()["name"] ?? doc.id}'`);
		});

		return ownedResources;
	}

	private async deleteUserAuth(): Promise<boolean> {
		const user = this.auth.currentUser;
		if (user) {
			try {
				await user.delete();
				return true;
			} catch (error) {
				this.loggingService.error("User Auth Deletion failed:", error);
				return false;
			}
		}
		return false;
	}
}
