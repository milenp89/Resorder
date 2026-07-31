import {
	Injectable,
	inject,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import { map } from "rxjs";
import {
	Firestore,
	collection,
	query,
	orderBy,
	collectionChanges,
	doc,
	getDoc,
} from "@angular/fire/firestore";
import {
	serverTimestamp,
	writeBatch,
	arrayUnion,
	updateDoc,
	arrayRemove,
	type DocumentData,
	type DocumentReference,
	getDocs,
} from "firebase/firestore";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { NotificationService } from "@core/services/notification.service";
import { toSignal } from "@angular/core/rxjs-interop";
import {
	Restaurant,
	RestaurantUsers,
	RestaurantUsersForm,
	UserUIDandDocument,
	UserRestaurantRoles,
} from "@shared/models/index.models";
import { AuthService } from "@core/services/auth.service";
import { RestaurantAndCompanyService } from "@core/services/restaurant-and-company.service";
import { LoggingService } from "@core/services/logging.service";

@Injectable({
	providedIn: "root",
})
export class RestaurantsService {
	// Prefer functional DI with inject() in Angular 20
	private readonly firestore = inject(Firestore);
	private readonly firestoreShared = inject(FirestoreSharedService);
	private readonly photosProcessingService = inject(PhotosProcessingService);
	private readonly notificationService = inject(NotificationService);
	private readonly injector = inject(Injector);
	private readonly authService = inject(AuthService);
	private readonly restaurantAndCompanyService = inject(
		RestaurantAndCompanyService,
	);
	private readonly loggingService = inject(LoggingService);

	// Stream of per-change events, preserving snapshotChanges semantics
	private readonly restaurantsChanges$ = collectionChanges(
		query(
			collection(this.firestore, "restaurants"),
			orderBy("default", "desc"),
		),
	).pipe(
		map((changes) =>
			changes.map(({ doc }) => {
				const id = doc.id;
				const data = doc.data() as DocumentData;
				return { id, data };
			}),
		),
	);

	// Signal-based state for Angular 20 best practices (optional consumption path)
	readonly restaurantsChangesSignal = toSignal(this.restaurantsChanges$, {
		initialValue: [] as { id: string; data: DocumentData }[],
	});

	// Preserves original API: returns Observable of per-change arrays
	getRestaurants() {
		return this.restaurantsChanges$;
	}

	// Fetch a single restaurant document by id
	async getRestaurant(
		uId: string,
		docId: string,
	): Promise<Restaurant | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const docRef = doc(this.firestore, "restaurants", docId);
				const snap = await getDoc(docRef);
				return (snap.data() as Restaurant | undefined) ?? null;
			} catch (error) {
				this.loggingService.error(
					`getRestaurant failed. User with UID <${uId}> is trying to access <${location.href}> or docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			}
		});
	}
	// Create a restaurant and related documents using modular Firestore APIs
	async createRestaurant(
		uId: string,
		restaurantData: Restaurant,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const requestorUserRole: string | null =
				this.authService.currentUser()?.role ?? null;

			// Resolve owner data via shared service
			const ownerUserData =
				(await this.restaurantAndCompanyService.getOwnerData(
					restaurantData,
				)) as UserUIDandDocument | false;
			if (!ownerUserData) return false;

			// Generate a new document reference to obtain an ID
			const restaurantDocRef = doc(
				collection(this.firestore, "restaurants"),
			);
			const restaurantId = restaurantDocRef.id;

			const createdAndUpdatedAt = {
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			const dataWithTimestamp_restaurant: any = {
				...restaurantData,
				...{ logoUrl: null },
				...ownerUserData.documentUpdateData,
				...createdAndUpdatedAt,
			};

			if (requestorUserRole) {
				if (
					requestorUserRole !== "owner" &&
					requestorUserRole !== "admin"
				) {
					// Adjust restaurantDocument to add it in the Review restaurants collection if the user is not Admin or Owner
					dataWithTimestamp_restaurant.status =
						"disabled_pendingReview";
				} else {
					dataWithTimestamp_restaurant.status = "enabled";
				}
			} else {
				dataWithTimestamp_restaurant.status = "disabled";
			}

			const dataWithTimestamp_restaurantName: any = {
				...createdAndUpdatedAt,
				...{
					restaurantRef: restaurantDocRef,
					restaurantUID: restaurantId,
				},
			};

			// Batch writes for atomic creation
			const restaurantCreate_batch = writeBatch(this.firestore);

			// Target document references using modular API
			const restaurantNameDocRef: DocumentReference<DocumentData> = doc(
				this.firestore,
				"restaurantsNames",
				restaurantData.name,
			);

			const restaurantRolesDocRef: DocumentReference<DocumentData> = doc(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantRoles",
			);

			// Fetch parent company by name
			const parentCompanyDocuments: any[] =
				await this.firestoreShared.getDocumentsByKeyAndValue(
					"companies",
					"name",
					restaurantData.parentCompanyName,
				);

			let parentCompanyData: DocumentData = {};
			if (
				Array.isArray(parentCompanyDocuments) &&
				parentCompanyDocuments.length === 1
			) {
				parentCompanyData = parentCompanyDocuments[0].data();
				dataWithTimestamp_restaurant.parentCompanyRef =
					parentCompanyDocuments[0].ref;
				dataWithTimestamp_restaurant.parentCompanyUID =
					parentCompanyDocuments[0].ref.id;
			} else {
				this.loggingService.error(
					`Parent Company not gathered as more or less than 1 results are returned by name ${restaurantData.parentCompanyName}`,
				);
				return false;
			}

			// Set owner user role arrays
			dataWithTimestamp_restaurant["roles"] = {
				viewer: [
					...new Set([
						ownerUserData.documentUpdateData["ownerUID"],
						parentCompanyData["ownerUID"],
					]),
				],
				admin: [
					...new Set([
						ownerUserData.documentUpdateData["ownerUID"],
						parentCompanyData["ownerUID"],
					]),
				],
			};

			const dataWithTimestamp_restaurantRoles: UserRestaurantRoles = {
				role: "owner",
				email: restaurantData.ownerEmail,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			// Queue batched writes
			restaurantCreate_batch.set(
				restaurantDocRef,
				dataWithTimestamp_restaurant,
			);
			restaurantCreate_batch.set(
				restaurantNameDocRef,
				dataWithTimestamp_restaurantName,
			);
			restaurantCreate_batch.set(
				restaurantRolesDocRef,
				dataWithTimestamp_restaurantRoles,
			);

			restaurantCreate_batch.update(
				dataWithTimestamp_restaurant.parentCompanyRef,
				{
					restaurantsRef: arrayUnion(
						dataWithTimestamp_restaurantName.restaurantRef,
					),
				},
			);

			return await restaurantCreate_batch.commit().then(
				async () => {
					if (
						restaurantData.logoUrl &&
						restaurantData.logoUrl.startsWith("blob:")
					) {
						// Add the Restaurant Logo, if any.
						const filePathAndName = `images/restaurantLogoPhotos/${restaurantId}`;
						const imageBlob = await fetch(
							restaurantData.logoUrl,
						).then((r) => r.blob());
						const restaurantLogoPictureUrl_response =
							await this.photosProcessingService.uploadPicture(
								imageBlob,
								filePathAndName,
							);
						if (restaurantLogoPictureUrl_response) {
							const dataWithTimestamp_restaurantOnlyLogoUrl = {
								updatedAt: serverTimestamp(),
								logoUrl: restaurantLogoPictureUrl_response,
							};

							await runInInjectionContext(this.injector, () =>
								updateDoc(
									restaurantDocRef,
									dataWithTimestamp_restaurantOnlyLogoUrl,
								),
							).catch((error) => {
								this.notificationService.warn(
									"Снимката с Лого на ресторанта не е добавено",
								);
								this.loggingService.error(
									`Restaurant Logo not added on the User. User with UID <${uId}> is trying create Restaurant attaching Logo <${restaurantId}>. The error received is:`,
									error,
								);
							});
						} else {
							this.notificationService.warn(
								"Снимката с Лого на ресторанта не е добавено",
							);
							if (Object.keys(restaurantData).length == 0) {
								return false;
							}
						}
					}

					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Restaurant not created. User with UID <${uId}> is trying to create new Restaurant with docId <${restaurantId}>. The error received is:`,
						error,
					);
					if (dataWithTimestamp_restaurant.logoUrl) {
						await this.photosProcessingService.deletePicture(
							`images/restaurantLogoPhotos/${restaurantId}`,
						); //Delete Restaurant logo when the User Update fails;
					}
					return false;
				},
			);
		});
	}

	async updateRestaurant(
		uId: string,
		restaurantId: string,
		restaurantData: Restaurant,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			let directlyUpdateRestaurant = true;
			const requestorUserRole: string | null =
				this.authService.currentUser()?.role ?? null;

			if (
				restaurantData.country &&
				restaurantData.country !== "България"
			) {
				restaurantData.district = null;
				restaurantData.municipality = null;
				restaurantData.place = null;
				restaurantData.placeDistrictMunicipality = null;
			}

			const dataWithTimestamp_restaurant: any = {
				...restaurantData,
				...{ updatedAt: serverTimestamp() },
			};

			if (restaurantData.logoUrl) {
				const filePathAndName = `images/restaurantLogoPhotos/${restaurantId}`;
				const imageBlob = await fetch(restaurantData.logoUrl).then(
					(r) => r.blob(),
				);
				const restaurantLogoPictureUrl_response =
					await this.photosProcessingService.uploadPicture(
						imageBlob,
						filePathAndName,
					);
				if (restaurantLogoPictureUrl_response) {
					dataWithTimestamp_restaurant.logoUrl =
						restaurantLogoPictureUrl_response;
				} else {
					this.notificationService.warn(
						"Снимката с Лого на фирмата не е добавено",
					);
					if (Object.keys(restaurantData).length == 0) {
						return false;
					}
				}
			}

			const restaurantData_old: Restaurant | null =
				(await this.getRestaurant(uId, restaurantId).catch((error) => {
					this.loggingService.error(
						`Old Restaurant details not gathered. User with UID <${uId}> is trying to update new Restaurant with docId <${restaurantId}>. The error received is:`,
						error,
					);
					return null;
				})) as Restaurant | null;

			if (!restaurantData_old) return false;

			const restaurantUpdate_batch = writeBatch(this.firestore);
			const restaurantDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
			);

			if (restaurantData.ownerEmail) {
				const ownerUserData =
					await this.restaurantAndCompanyService.getOwnerData({
						...restaurantData,
						...{
							name:
								restaurantData.name || restaurantData_old.name,
						},
					});
				if (!ownerUserData) return false;
				Object.assign(
					dataWithTimestamp_restaurant,
					ownerUserData.documentUpdateData,
				);
			}

			if (restaurantData.name || restaurantData.ownerEmail) {
				// const ownerUserData = await this.firestoreShared.getOwnerData({
				// 	...restaurantData,
				// 	...{
				// 	name: restaurantData.name || restaurantData_old.name,
				// 	},
				// });
				// if (!ownerUserData) return false;

				if (
					(requestorUserRole &&
						requestorUserRole !== "owner" &&
						requestorUserRole !== "admin") ||
					!requestorUserRole
				) {
					if (
						restaurantData_old.status &&
						typeof restaurantData_old.status === "string" &&
						restaurantData_old.status.startsWith("enabled")
					) {
						const status = "enabled_updatePendingReview";
						restaurantUpdate_batch.update(restaurantDocRef, {
							status,
						});

						const restaurantPendingReviewDocRef = doc(
							this.firestore,
							"restaurantsPendingReviews",
							restaurantId,
						);

						restaurantUpdate_batch.set(
							restaurantPendingReviewDocRef,
							{
								...dataWithTimestamp_restaurant,
								...{
									createdAt:
										dataWithTimestamp_restaurant.updatedAt,
									restaurantUID: restaurantId,
									restaurantRef: restaurantDocRef,
								},
							},
						);

						if (restaurantData.name && restaurantData_old.name) {
							const restaurantNamesDocumentsToDelete =
								await this.firestoreShared.getDocumentsByKeyAndValue(
									"restaurantsNames",
									"restaurantUID",
									restaurantId,
									restaurantData_old.name,
								);
							restaurantNamesDocumentsToDelete.forEach(
								(d: any) => {
									restaurantUpdate_batch.delete(d.ref);
								},
							);
						}

						directlyUpdateRestaurant = false;
					}
				}

				if (restaurantData.name && restaurantData_old.name) {
					const dataWithTimestamp_restaurantName =
						(await this.firestoreShared
							.checkIfDocumentByNameIsAvailable(
								"restaurantsNames",
								restaurantData_old.name,
								true,
							)
							.catch((error) => {
								this.loggingService.error(
									`Old restaurantNames details not gathered. User with UID <${uId}> is trying to create new Restaurant with docId <${restaurantData_old.name}>. The error received is:`,
									error,
								);
								return false;
							})) as Restaurant;

					if (
						!dataWithTimestamp_restaurantName ||
						Object.keys(dataWithTimestamp_restaurantName).length ===
							0
					) {
						this.loggingService.error(
							`No Restaurant Names were found. User with UID <${uId}> is trying to create new Restaurant with docId <${restaurantData_old.name}>`,
						);
						return false;
					}

					(dataWithTimestamp_restaurantName as any).updatedAt =
						dataWithTimestamp_restaurant.updatedAt;

					const restaurantNameDocRef_new = doc(
						this.firestore,
						"restaurantsNames",
						restaurantData.name!,
					);

					restaurantUpdate_batch.set(
						restaurantNameDocRef_new,
						dataWithTimestamp_restaurantName,
					);

					if (directlyUpdateRestaurant) {
						const restaurantNameDocRef_old = doc(
							this.firestore,
							"restaurantsNames",
							restaurantData_old.name!,
						);
						restaurantUpdate_batch.delete(restaurantNameDocRef_old);
					}
				}

				if (restaurantData.ownerEmail) {
					const ownerUID = restaurantData_old["ownerUID"];
					if (!ownerUID) {
						this.loggingService.error(
							`Owner UID not found. User with UID <${uId}> is trying to update Restaurant with docId <${restaurantId}>`,
						);
						return false;
					}

					const currentOwnerSnap = await getDoc(
						doc(
							this.firestore,
							"restaurants",
							restaurantId,
							"restaurantRoles",
							ownerUID!,
						),
					);
					const currentOwnerExists = currentOwnerSnap.exists();

					if (!currentOwnerExists) {
						this.loggingService.error(
							`Existing restaurantRole cannot be found for restaurant with UID <${restaurantId}> and User ID <${restaurantData_old["ownerUID"]}>. User with UID <${uId}> is trying to update Restaurant with docId <${restaurantId}>`,
						);
						return false;
					}

					if (directlyUpdateRestaurant) {
						let parentCompanyUID =
							restaurantData_old.parentCompanyUID;
						if (restaurantData.parentCompanyName) {
							const parentCompanyDocuments_new =
								await this.firestoreShared.getDocumentsByKeyAndValue(
									"companies",
									"name",
									restaurantData.parentCompanyName,
								);

							if (
								Array.isArray(parentCompanyDocuments_new) &&
								parentCompanyDocuments_new.length === 1
							) {
								parentCompanyUID =
									parentCompanyDocuments_new[0].ref.id;
							} else {
								this.loggingService.error(
									`New Parent Company not gathered as more or less than 1 results are returned by name ${restaurantData.parentCompanyName}`,
								);
								return false;
							}
						}

						const sameParentCompanyOwnerSnap = await getDoc(
							doc(
								this.firestore,
								"companies",
								parentCompanyUID!,
								"companyRoles",
								restaurantData_old["ownerUID"]!,
							),
						);
						const sameParentCompanyOwnerData =
							sameParentCompanyOwnerSnap.data() as
								| DocumentData
								| undefined;

						if (!sameParentCompanyOwnerData) {
							const rolesToRemove = {
								"roles.viewer": arrayRemove(
									restaurantData_old["ownerUID"],
								),
								"roles.admin": arrayRemove(
									restaurantData_old["ownerUID"],
								),
							};
							restaurantUpdate_batch.update(
								restaurantDocRef,
								rolesToRemove,
							);
						} else if (
							sameParentCompanyOwnerData["role"] === "operator" ||
							sameParentCompanyOwnerData["role"] === "waiter"
						) {
							const rolesToRemove = {
								"roles.admin": arrayRemove(
									restaurantData_old["ownerUID"],
								),
							};
							restaurantUpdate_batch.update(
								restaurantDocRef,
								rolesToRemove,
							);
						}

						const newOwnerUID =
							dataWithTimestamp_restaurant["ownerUID"];
						const oldOwnerUID = restaurantData_old["ownerUID"];

						if (!newOwnerUID || !oldOwnerUID) {
							this.loggingService.error(
								`Owner UID not found. User with UID <${uId}> is trying to update Restaurant with docId <${restaurantId}>`,
							);
							return false;
						}

						const ownerDocRef_new = doc(
							this.firestore,
							"restaurants",
							restaurantId,
							"restaurantRoles",
							newOwnerUID,
						);

						const dataWithTimestamp_owner_new: UserRestaurantRoles =
							{
								role: "owner",
								email: dataWithTimestamp_restaurant.ownerEmail,
								createdAt: serverTimestamp(),
								updatedAt: serverTimestamp(),
							};

						const ownerDocRef_old = doc(
							this.firestore,
							"restaurants",
							restaurantId,
							"restaurantRoles",
							oldOwnerUID,
						);

						restaurantUpdate_batch.set(
							ownerDocRef_new,
							dataWithTimestamp_owner_new,
						);
						restaurantUpdate_batch.delete(ownerDocRef_old);

						const rolesToAdd = {
							"roles.viewer": arrayUnion(
								dataWithTimestamp_restaurant["ownerUID"],
							),
							"roles.admin": arrayUnion(
								dataWithTimestamp_restaurant["ownerUID"],
							),
						};
						restaurantUpdate_batch.update(
							restaurantDocRef,
							rolesToAdd,
						);
					}
				}
			}

			if (restaurantData.parentCompanyName) {
				const parentCompanyDocuments_old =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"companies",
						"name",
						restaurantData_old.parentCompanyName,
					);

				let parentCompanyData_old: DocumentData = {};
				if (
					Array.isArray(parentCompanyDocuments_old) &&
					parentCompanyDocuments_old.length === 1
				) {
					parentCompanyData_old =
						parentCompanyDocuments_old[0].data();
				} else {
					this.loggingService.error(
						`Old Parent Company not gathered as more or less than 1 results are returned by name ${restaurantData_old.parentCompanyName}`,
					);
					return false;
				}

				const parentCompanyDocuments_new =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"companies",
						"name",
						restaurantData.parentCompanyName,
					);

				let parentCompanyData_new: DocumentData = {};
				if (
					Array.isArray(parentCompanyDocuments_new) &&
					parentCompanyDocuments_new.length === 1
				) {
					parentCompanyData_new =
						parentCompanyDocuments_new[0].data();
					(dataWithTimestamp_restaurant as any).parentCompanyRef =
						parentCompanyDocuments_new[0].ref;
					(dataWithTimestamp_restaurant as any).parentCompanyUID =
						parentCompanyDocuments_new[0].ref.id;
				} else {
					this.loggingService.error(
						`New Parent Company not gathered as more or less than 1 results are returned by name ${restaurantData.parentCompanyName}`,
					);
					return false;
				}

				if (
					parentCompanyData_old["ownerUID"] !==
					parentCompanyData_new["ownerUID"]
				) {
					const companyOwnerAdminSnap = await getDoc(
						doc(
							this.firestore,
							"restaurants",
							restaurantDocRef.id,
							"restaurantRoles",
							parentCompanyData_old["ownerUID"],
						),
					);
					const companyOwnerAlreadyAddedAsRestaurantAdmin =
						companyOwnerAdminSnap.data() as
							| DocumentData
							| undefined;

					if (!companyOwnerAlreadyAddedAsRestaurantAdmin) {
						const rolesToRemove_restaurant = {
							"roles.viewer": arrayRemove(
								parentCompanyData_old["ownerUID"],
							),
							"roles.admin": arrayRemove(
								parentCompanyData_old["ownerUID"],
							),
						};
						restaurantUpdate_batch.update(
							restaurantDocRef,
							rolesToRemove_restaurant,
						);
					} else if (
						companyOwnerAlreadyAddedAsRestaurantAdmin["role"] ===
							"operator" ||
						companyOwnerAlreadyAddedAsRestaurantAdmin["role"] ===
							"waiter"
					) {
						const rolesToRemove_restaurant = {
							"roles.admin": arrayRemove(
								parentCompanyData_old["ownerUID"],
							),
						};
						restaurantUpdate_batch.update(
							restaurantDocRef,
							rolesToRemove_restaurant,
						);
					}

					const rolesToAdd = {
						"roles.viewer": arrayUnion(
							parentCompanyData_new["ownerUID"],
						),
						"roles.admin": arrayUnion(
							parentCompanyData_new["ownerUID"],
						),
					};

					restaurantUpdate_batch.update(restaurantDocRef, rolesToAdd);
				}
			}

			if (directlyUpdateRestaurant) {
				restaurantUpdate_batch.update(
					restaurantDocRef,
					dataWithTimestamp_restaurant,
				);
			}

			return restaurantUpdate_batch.commit().then(
				() => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to update Restaurant with docId <${restaurantId}>. The error received is:`,
						error,
					);
					if (dataWithTimestamp_restaurant.logoUrl) {
						await this.photosProcessingService.deletePicture(
							`images/restaurantLogoPhotos/${restaurantId}`,
						);
					}
					return false;
				},
			);
		});
	}
	async deleteRestaurant(restaurantId: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const restaurantData: Restaurant | null = await this.getRestaurant(
				uId,
				restaurantId,
			).catch((error) => {
				this.loggingService.error(
					`Restaurant details not gathered. User with UID <${uId}> is trying to delete Restaurant with docId <${restaurantId}>. The error received is:`,
					error,
				);
				return null;
			});
			if (!restaurantData) return false;

			const restaurantDelete_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
			);
			restaurantDelete_batch.delete(restaurantDocRef);

			const restaurantNameDocRef = doc(
				this.firestore,
				"restaurantsNames",
				restaurantData.name!,
			);
			restaurantDelete_batch.delete(restaurantNameDocRef);

			const restaurantRolesColRef = collection(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantRoles",
			);
			const restaurantRolesSnap = await getDocs(restaurantRolesColRef);
			restaurantRolesSnap.docs.forEach((d) => {
				restaurantDelete_batch.delete(d.ref);
			});

			if (restaurantData.parentCompanyUID) {
				const parentCompanyDocRef = doc(
					this.firestore,
					"companies",
					restaurantData.parentCompanyUID,
				);
				restaurantDelete_batch.update(parentCompanyDocRef, {
					restaurantsRef: arrayRemove(restaurantDocRef),
				});
			}

			return await restaurantDelete_batch.commit().then(
				async () => {
					await this.photosProcessingService.deletePicture(
						`images/restaurantLogoPhotos/${restaurantId}`,
					); // Delete Restaurant logo
					return true;
				},
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to delete Restaurant with docId <${restaurantId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}
	async approvePendingReview(docId: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const data = (await this.getRestaurant(uId, docId).catch(
				(error) => {
					this.loggingService.error(
						`Restaurant details not gathered. User with UID <${uId}> is trying to approvePendingReview for Restaurant with docId <${docId}>. The error received is:`,
						error,
					);
					return null;
				},
			)) as Restaurant | null;

			const approvePendingReview_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(this.firestore, "restaurants", docId);

			if (data?.status === "disabled_pendingReview") {
				const dataWithTimestamp = {
					status: "enabled",
					updatedAt: serverTimestamp(),
				};

				approvePendingReview_batch.update(
					restaurantDocRef,
					dataWithTimestamp,
				);
			} else {
				const dataFromPendingReview: Restaurant =
					await this.getDataFromPendingReview(docId);

				delete (dataFromPendingReview as any).restaurantRef;
				delete (dataFromPendingReview as any).restaurantUID;

				const dataWithTimestamp = {
					...dataFromPendingReview,
					status: "enabled",
					updatedAt: serverTimestamp(),
				};

				approvePendingReview_batch.update(
					restaurantDocRef,
					dataWithTimestamp,
				);

				const pendingReviewDocRef = doc(
					this.firestore,
					"restaurantsPendingReviews",
					docId,
				);
				approvePendingReview_batch.delete(pendingReviewDocRef);

				if (dataFromPendingReview.name) {
					const namesDocumentsToDelete =
						await this.firestoreShared.getDocumentsByKeyAndValue(
							"restaurantsNames",
							"restaurantUID",
							docId,
							dataFromPendingReview.name,
						);
					namesDocumentsToDelete.forEach((d: any) => {
						approvePendingReview_batch.delete(d.ref);
					});
				}
			}

			return await approvePendingReview_batch.commit().then(
				() => true,
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to Approve Pending Review for Restaurant with docId <${docId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async declinePendingReview(docId: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const data: Restaurant | null = (await this.getRestaurant(
				uId,
				docId,
			).catch((error) => {
				this.loggingService.error(
					`Restaurant details not gathered. User with UID <${uId}> is trying to declinePendingReview for Restaurant with docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			})) as Restaurant | null;

			const dataWithTimestamp = {
				status: "enabled",
				// updatedAt: serverTimestamp(),
			};

			const declinePendingReview_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(this.firestore, "restaurants", docId);

			if (data?.status === "disabled_pendingReview") {
				// To add conditions here and add more statuses
				return await this.deleteRestaurant(docId);
			} else {
				declinePendingReview_batch.update(
					restaurantDocRef,
					dataWithTimestamp,
				);

				const pendingReviewDocRef = doc(
					this.firestore,
					"restaurantsPendingReviews",
					docId,
				);
				declinePendingReview_batch.delete(pendingReviewDocRef);

				if (!data) return false;

				const namesDocumentsToDelete =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"restaurantsNames",
						"restaurantUID",
						docId,
						data.name,
					);
				namesDocumentsToDelete.forEach((d: any) => {
					// Delete all restaurantNames, except the currently active one
					declinePendingReview_batch.delete(d.ref);
				});
			}

			return await declinePendingReview_batch.commit().then(
				() => true,
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to Approve Pending Review for Restaurant with docId <${docId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async getDataFromPendingReview(docId: string): Promise<Restaurant> {
		return runInInjectionContext(this.injector, async () => {
			const snap = await getDoc(
				doc(this.firestore, "restaurantsPendingReviews", docId),
			);
			const dataFromPendingReview = snap.data() as Restaurant | undefined;

			if (!dataFromPendingReview) {
				return {} as Restaurant;
			}

			delete (dataFromPendingReview as any).restaurantRef;
			delete (dataFromPendingReview as any).restaurantUID;
			return dataFromPendingReview;
		});
	}

	async getRestaurantUser(
		restaurantId: string,
		userId: string,
	): Promise<any> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();
			try {
				const snap = await getDoc(
					doc(
						this.firestore,
						"restaurants",
						restaurantId,
						"restaurantRoles",
						userId,
					),
				);
				return snap.data();
			} catch (error) {
				this.loggingService.error(
					`getRestaurantUser failed. User with UID <${uId}> is trying to access <${location.href}> or docId <restaurants/${restaurantId}/restaurantRoles/${userId}>. The error received is:`,
					error,
				);
				return null;
			}
		});
	}

	async createRestaurantUser(
		restaurantId: string,
		restaurantUserData: RestaurantUsersForm,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const ownerUserData =
				(await this.restaurantAndCompanyService.getOwnerData(
					restaurantUserData,
				)) as UserUIDandDocument | false;
			if (!ownerUserData) return false;

			const dataWithTimestamp_restaurantRoles: UserRestaurantRoles = {
				...restaurantUserData,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			const restaurantUserCreate_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
			);

			const ownerUID = ownerUserData?.documentUpdateData?.ownerUID;

			if (!restaurantId || !ownerUID) {
				// handle missing data: return, throw, or show a message
				return false;
			}
			const restaurantRolesDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantRoles",
				ownerUID,
			);

			if (restaurantUserData["role"] === "admin") {
				const rolesToAdd_restaurant = {
					"roles.admin": arrayUnion(
						ownerUserData.documentUpdateData["ownerUID"],
					),
					"roles.viewer": arrayUnion(
						ownerUserData.documentUpdateData["ownerUID"],
					),
				};
				restaurantUserCreate_batch.update(
					restaurantDocRef,
					rolesToAdd_restaurant,
				);
			} else {
				const rolesToAdd_restaurant = {
					"roles.viewer": arrayUnion(
						ownerUserData.documentUpdateData["ownerUID"],
					),
				};
				restaurantUserCreate_batch.update(
					restaurantDocRef,
					rolesToAdd_restaurant,
				);
			}

			restaurantUserCreate_batch.set(
				restaurantRolesDocRef,
				dataWithTimestamp_restaurantRoles,
			);

			return await restaurantUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Restaurant User not created. User with UID <${uId}> is trying to create new Restaurant User with email <${restaurantUserData.email}> for restaurant <${restaurantId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async updateRestaurantUser(
		restaurantId: string,
		userId: string,
		restaurantUserData: RestaurantUsers,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const dataWithTimestamp_restaurantRoles: UserRestaurantRoles = {
				...restaurantUserData,
				updatedAt: serverTimestamp(),
			};

			const restaurantUserCreate_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
			);

			const restaurantRolesDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantRoles",
				userId,
			);

			if (restaurantUserData["role"] === "admin") {
				const rolesToAdd_restaurant = {
					"roles.admin": arrayUnion(userId),
				};
				restaurantUserCreate_batch.update(
					restaurantDocRef,
					rolesToAdd_restaurant,
				);
			} else {
				const rolesToAdd_restaurant = {
					"roles.admin": arrayRemove(userId),
				};
				restaurantUserCreate_batch.update(
					restaurantDocRef,
					rolesToAdd_restaurant,
				);
			}

			restaurantUserCreate_batch.set(
				restaurantRolesDocRef,
				dataWithTimestamp_restaurantRoles as DocumentData,
				{ merge: true },
			);

			return await restaurantUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Restaurant User not created. User with UID <${uId}> is trying to create new Restaurant User with email <${restaurantUserData.email}> for restaurant <${restaurantId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async deleteRestaurantUser(
		restaurantId: string,
		userId: string,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const restaurantUserCreate_batch = writeBatch(this.firestore);

			const restaurantDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
			);

			const restaurantRolesDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantRoles",
				userId,
			);

			const rolesToRemove_restaurant = {
				"roles.viewer": arrayRemove(userId),
				"roles.admin": arrayRemove(userId),
			};
			restaurantUserCreate_batch.update(
				restaurantDocRef,
				rolesToRemove_restaurant,
			);

			restaurantUserCreate_batch.delete(restaurantRolesDocRef);

			return await restaurantUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Restaurant User not deleted. User with UID <${uId}> is trying to delete Restaurant User with uid <${userId}> for restaurant <${restaurantId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async deleteRestaurantTable(
		restaurantId: string,
		tableId: string,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const restaurantTableCreate_batch = writeBatch(this.firestore);

			const restaurantTablesDocRef = doc(
				this.firestore,
				"restaurants",
				restaurantId,
				"restaurantTables",
				tableId,
			);

			restaurantTableCreate_batch.delete(restaurantTablesDocRef);

			return await restaurantTableCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Restaurant Table not deleted. User with UID <${uId}> is trying to delete Restaurant Table with id <${tableId}> for restaurant <${restaurantId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}
}
