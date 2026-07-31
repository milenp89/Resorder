// src/app/services/companies/companies.service.ts
import {
	Injectable,
	inject,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import {
	BehaviorSubject,
	Observable,
	debounceTime,
	distinctUntilChanged,
	map,
	switchMap,
} from "rxjs";
import {
	Firestore,
	collection,
	doc,
	getDoc,
	collectionChanges,
	query,
	writeBatch,
	updateDoc,
} from "@angular/fire/firestore";
import {
	where,
	orderBy,
	startAt,
	endAt,
	limit,
	type DocumentData,
	serverTimestamp,
	DocumentReference,
	arrayRemove,
	arrayUnion,
	getDocs,
} from "firebase/firestore";
import {
	Company,
	CompanyUsers,
	CompanyWrite,
	UserCompanyRoles,
	UserUIDandDocument,
} from "@shared/models/index.models";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { NotificationService } from "@core/services/notification.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { AuthService } from "@core/services/auth.service";
import { RestaurantAndCompanyService } from "@core/services/restaurant-and-company.service";
import { LoggingService } from "@core/services/logging.service";

@Injectable({
	providedIn: "root",
})
export class CompaniesService {
	// Functional DI with inject() (Angular 20 best practice)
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

	// Avoid Router in service DI to keep injector graph simple; infer admin from location
	private get isAdminEndpoint(): boolean {
		try {
			return typeof window !== "undefined"
				? window.location.pathname.startsWith("/admin/")
				: false;
		} catch {
			return false;
		}
	}

	async getCompany(uId: string, docId: string): Promise<Company | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const snap = await getDoc(
					doc(this.firestore, "companies", docId),
				);
				return (snap.data() as Company) ?? null;
			} catch (error) {
				this.loggingService.error(
					`getCompany failed. User with UID <${uId}> is trying to access <${location.href}> or docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			}
		});
	}

	getCompaniesObservable(start: BehaviorSubject<string>): Observable<any[]> {
		const userId = this.authService.userId();
		const isAdminEndpoint = this.isAdminEndpoint;

		return start.pipe(
			switchMap((startText) => {
				const endText = startText + "\uf8ff";

				// Build query constraints per endpoint
				const baseConstraints = [
					where("status", "in", [
						"enabled",
						"enabled_updatePendingReview",
					]),
					orderBy("name"),
					startAt(startText),
					endAt(endText),
					limit(10),
				];

				const constraints = isAdminEndpoint
					? baseConstraints
					: [
							where("status", "in", [
								"enabled",
								"enabled_updatePendingReview",
							]),
							where(
								"roles.viewer",
								"array-contains",
								userId.trim(),
							),
							orderBy("name"),
							startAt(startText),
							endAt(endText),
							limit(10),
						];

				const q = query(
					collection(this.firestore, "companies"),
					...constraints,
				);

				return collectionChanges(q).pipe(
					debounceTime(500),
					distinctUntilChanged(),
					map((changes) =>
						changes.map(({ doc }) => {
							const id = doc.id;
							const data = doc.data() as DocumentData;
							return { id, ...data };
						}),
					),
				);
			}),
		);
	}

	getCompanies(): Observable<string[]> {
		const q = query(collection(this.firestore, "companies"));
		return collectionChanges(q).pipe(
			map((changes) =>
				changes.map(({ doc }) => {
					const data = doc.data() as Company;
					return data.name;
				}),
			),
		);
	}

	async createCompany(uId: string, companyData: Company): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const ownerUserData =
				(await this.restaurantAndCompanyService.getOwnerData(
					companyData,
				)) as UserUIDandDocument | false;

			if (!ownerUserData || !ownerUserData.documentUpdateData?.ownerUID)
				return false;

			// Generate new company id via modular API
			const companyDocRef = doc(collection(this.firestore, "companies"));
			const companyId = companyDocRef.id;

			const createdAndUpdatedAt = {
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			// Destructure roles out to avoid type conflict during creation
			const { roles, ...companyDataRest } = companyData;
			const dataWithTimestamp_company: Partial<CompanyWrite> = {
				...companyDataRest,
				logoUrl: null,
				...ownerUserData.documentUpdateData,
				...createdAndUpdatedAt,
			};

			// Requestor role logic preserved
			const requestorUserRole: string | null =
				this.authService.currentUser()?.role ?? null;

			if (requestorUserRole) {
				if (
					requestorUserRole !== "owner" &&
					requestorUserRole !== "admin"
				) {
					dataWithTimestamp_company.status = "disabled_pendingReview";
				} else {
					dataWithTimestamp_company.status = "enabled";
				}
			} else {
				dataWithTimestamp_company.status = "disabled";
			}

			const dataWithTimestamp_companyName = {
				...createdAndUpdatedAt,
				companyRef: companyDocRef,
				companyUID: companyId,
			};

			const dataWithTimestamp_companyEIK = {
				...createdAndUpdatedAt,
				companyRef: companyDocRef,
				companyUID: companyId,
			};

			// Initial roles include the owner
			dataWithTimestamp_company.roles = {
				viewer: [ownerUserData.documentUpdateData.ownerUID!],
				admin: [ownerUserData.documentUpdateData.ownerUID!],
			};

			const dataWithTimestamp_companyRoles: UserCompanyRoles = {
				role: "owner",
				email: companyData.ownerEmail,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			// Batch writes (modular API)
			const companyCreate_batch = writeBatch(this.firestore);

			const companyNameDocRef = doc(
				this.firestore,
				"companiesNames",
				companyData.name,
			);
			const companyEIKDocRef = doc(
				this.firestore,
				"companiesEIK",
				companyData.EIK!,
			);
			const companyRolesDocRef = doc(
				this.firestore,
				"companies",
				companyId,
				"companyRoles",
				ownerUserData.documentUpdateData.ownerUID,
			);

			companyCreate_batch.set(companyDocRef, dataWithTimestamp_company);
			companyCreate_batch.set(
				companyNameDocRef,
				dataWithTimestamp_companyName,
			);
			companyCreate_batch.set(
				companyEIKDocRef,
				dataWithTimestamp_companyEIK,
			);
			companyCreate_batch.set(
				companyRolesDocRef,
				dataWithTimestamp_companyRoles,
			);

			return await companyCreate_batch.commit().then(
				async () => {
					if (
						companyData.logoUrl &&
						companyData.logoUrl.startsWith("blob:")
					) {
						// Upload Company Logo, if provided
						const filePathAndName = `images/companyLogoPhotos/${companyId}`;
						const imageBlob = await fetch(companyData.logoUrl).then(
							(r) => r.blob(),
						);
						const companyLogoPictureUrl_response =
							await this.photosProcessingService.uploadPicture(
								imageBlob,
								filePathAndName,
							);
						if (companyLogoPictureUrl_response) {
							const dataWithTimestamp_companyOnlyLogoUrl = {
								updatedAt: serverTimestamp(),
								logoUrl: companyLogoPictureUrl_response,
							};

							await updateDoc(
								companyDocRef,
								dataWithTimestamp_companyOnlyLogoUrl,
							).catch((error) => {
								this.notificationService.warn(
									"Снимката с Лого на фирмата не е добавено",
								);
								this.loggingService.error(
									`Company Logo not added on the User. User with UID <${uId}> is trying create Company attaching Logo <${companyId}>. The error received is:`,
									error,
								);
							});
						} else {
							this.notificationService.warn(
								"Снимката с Лого на фирмата не е добавено",
							);
							if (Object.keys(companyData).length == 0) {
								return false;
							}
						}
					}

					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Company not created. User with UID <${uId}> is trying to create new Company with docId <${companyId}>. The error received is:`,
						error,
					);
					if (dataWithTimestamp_company.logoUrl) {
						await this.photosProcessingService.deletePicture(
							`images/companyLogoPhotos/${companyId}`,
						); // Delete Company logo when the creation fails
					}
					return false;
				},
			);
		});
	}
	async updateCompany(
		uId: string,
		companyId: string,
		companyData: Company,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			let directlyUpdateCompany = true;

			if (companyData.country && companyData.country !== "България") {
				companyData.district = null;
				companyData.municipality = null;
				companyData.place = null;
				companyData.placeDistrictMunicipality = null;
			}

			const dataWithTimestamp_company: any = {
				...companyData,
				updatedAt: serverTimestamp(),
			};

			if (companyData.logoUrl) {
				const filePathAndName = `images/companyLogoPhotos/${companyId}`;
				const imageBlob = await fetch(companyData.logoUrl).then((r) =>
					r.blob(),
				);
				const companyLogoPictureUrl_response =
					await this.photosProcessingService.uploadPicture(
						imageBlob,
						filePathAndName,
					);
				if (companyLogoPictureUrl_response) {
					dataWithTimestamp_company.logoUrl =
						companyLogoPictureUrl_response;
				} else {
					this.notificationService.warn(
						"Снимката с Лого на фирмата не е добавено",
					);
					if (Object.keys(companyData).length == 0) {
						return false;
					}
				}
			}

			const companyData_old: Company | null = await this.getCompany(
				uId,
				companyId,
			).catch((error) => {
				this.loggingService.error(
					`Old company details not gathered. User with UID <${uId}> is trying to update Company with docId <${companyId}>. The error received is:`,
					error,
				);
				return null;
			});

			if (!companyData_old) return false;

			const companyUpdate_batch = writeBatch(this.firestore);
			const companyDocRef = doc(this.firestore, "companies", companyId);

			// Handle owner email change
			if (
				companyData.ownerEmail &&
				companyData.ownerEmail !== companyData_old?.ownerEmail
			) {
				const ownerUserData =
					await this.restaurantAndCompanyService.getOwnerData({
						...companyData,
						EIK: companyData.EIK || companyData_old.EIK,
						name: companyData.name || companyData_old.name,
					});
				if (!ownerUserData) return false;

				Object.assign(
					dataWithTimestamp_company,
					ownerUserData.documentUpdateData,
				);
			}

			// Handle sensitive data changes (Name, EIK, Owner)
			if (companyData.name || companyData.EIK || companyData.ownerEmail) {
				if (!this.authService.isAuthorized(["owner", "admin"])) {
					if (
						companyData_old.status &&
						typeof companyData_old.status === "string" &&
						companyData_old.status.startsWith("enabled")
					) {
						const status = "enabled_updatePendingReview";
						companyUpdate_batch.update(companyDocRef, { status });

						const companyPendingReviewDocRef = doc(
							this.firestore,
							"companiesPendingReviews",
							companyId,
						);

						companyUpdate_batch.set(companyPendingReviewDocRef, {
							...dataWithTimestamp_company,
							createdAt: dataWithTimestamp_company.updatedAt,
							companyUID: companyId,
							companyRef: companyDocRef,
						});

						if (companyData.name) {
							const companyNamesDocumentsToDelete =
								await this.firestoreShared.getDocumentsByKeyAndValue(
									"companiesNames",
									"companyUID",
									companyId,
									companyData_old.name,
								);
							companyNamesDocumentsToDelete.forEach((d: any) => {
								companyUpdate_batch.delete(d.ref);
							});
						}

						if (companyData.EIK) {
							const companyEIKsDocumentsToDelete =
								companyData_old.EIK
									? await this.firestoreShared.getDocumentsByKeyAndValue(
											"companiesEIK",
											"companyUID",
											companyId,
											companyData_old.EIK,
										)
									: []; // If companyData_old.EIK is null, return an empty array
							companyEIKsDocumentsToDelete.forEach((d: any) => {
								companyUpdate_batch.delete(d.ref);
							});
						}

						directlyUpdateCompany = false;
					}
				}

				if (
					companyData.name &&
					companyData.name !== companyData_old?.name
				) {
					const dataWithTimestamp_companyName =
						(await this.firestoreShared
							.checkIfDocumentByNameIsAvailable(
								"companiesNames",
								companyData_old.name,
								true,
							)
							.catch((error) => {
								this.loggingService.error(
									`Old companyNames details not gathered. User with UID <${uId}> is trying to update Company with docId <${companyData_old.name}>. The error received is:`,
									error,
								);
								return false;
							})) as Company;

					if (
						!dataWithTimestamp_companyName ||
						Object.keys(dataWithTimestamp_companyName).length == 0
					) {
						this.loggingService.error(
							`No company Names were found. User with UID <${uId}> is trying to create new Company with docId <${companyData_old.name}>`,
						);
						return false;
					}

					(dataWithTimestamp_companyName as any).updatedAt =
						dataWithTimestamp_company.updatedAt;

					const companyNameDocRef_new = doc(
						this.firestore,
						"companiesNames",
						companyData.name,
					);

					companyUpdate_batch.set(
						companyNameDocRef_new,
						dataWithTimestamp_companyName,
					);

					if (directlyUpdateCompany) {
						const companyNameDocRef_old = doc(
							this.firestore,
							"companiesNames",
							companyData_old.name,
						);
						companyUpdate_batch.delete(companyNameDocRef_old);
					}
				}

				if (
					companyData.EIK &&
					companyData.EIK !== companyData_old.EIK
				) {
					const dataWithTimestamp_EIK = (await this.firestoreShared
						.checkIfDocumentByNameIsAvailable(
							"companiesEIK",
							companyData_old.EIK!,
							true,
						)
						.catch((error) => {
							this.loggingService.error(
								`Old EIK details not gathered. User with UID <${uId}> is trying to update Company with docId <${companyData_old.EIK}>. The error received is:`,
								error,
							);
							return false;
						})) as Company;

					if (
						!dataWithTimestamp_EIK ||
						Object.keys(dataWithTimestamp_EIK).length == 0
					) {
						this.loggingService.error(
							`No company EIK were found. User with UID <${uId}> is trying to create new Company with docId <${companyData_old.name}>`,
						);
						return false;
					}

					(dataWithTimestamp_EIK as any).updatedAt =
						dataWithTimestamp_company.updatedAt;

					const EIKDocRef_new = doc(
						this.firestore,
						"companiesEIK",
						companyData.EIK,
					);
					companyUpdate_batch.set(
						EIKDocRef_new,
						dataWithTimestamp_EIK,
					);

					if (directlyUpdateCompany && companyData_old.EIK) {
						const EIKDocRef_old = doc(
							this.firestore,
							"companiesEIK",
							companyData_old.EIK,
						);
						companyUpdate_batch.delete(EIKDocRef_old);
					}
				}

				if (
					companyData.ownerEmail &&
					companyData.ownerEmail !== companyData_old.ownerEmail
				) {
					const currentOwnerSnap = companyData_old.ownerUID
						? await getDoc(
								doc(
									this.firestore,
									"companies",
									companyId,
									"companyRoles",
									companyData_old.ownerUID,
								),
							)
						: null;
					const currentOwnerExists =
						currentOwnerSnap?.exists() ?? false;

					if (!currentOwnerExists) {
						this.loggingService.error(
							`Existing companyRole cannot be found for company with UID <${companyId}> and User ID <${companyData_old.ownerUID}>. User with UID <${uId}> is trying to update Company with docId <${companyId}>`,
						);
						return false;
					}

					if (directlyUpdateCompany) {
						for (
							let i = 0;
							i < (companyData_old.restaurantsRef?.length ?? 0);
							i++
						) {
							const restaurantRef = companyData_old
								.restaurantsRef![
								i
							] as DocumentReference<DocumentData>;

							const adminSnap = companyData_old.ownerUID
								? await getDoc(
										doc(
											this.firestore,
											"restaurants",
											restaurantRef.id,
											"restaurantRoles",
											companyData_old.ownerUID,
										),
									)
								: null;
							const companyOwnerAlreadyAddedAsRestaurantAdmin =
								adminSnap?.data() as DocumentData | undefined;

							if (!companyOwnerAlreadyAddedAsRestaurantAdmin) {
								const rolesToRemove_restaurant = {
									"roles.viewer": arrayRemove(
										companyData_old.ownerUID,
									),
									"roles.admin": arrayRemove(
										companyData_old.ownerUID,
									),
								};
								companyUpdate_batch.update(
									restaurantRef,
									rolesToRemove_restaurant,
								);
							} else if (
								companyOwnerAlreadyAddedAsRestaurantAdmin[
									"role"
								] === "operator" ||
								companyOwnerAlreadyAddedAsRestaurantAdmin[
									"role"
								] === "waiter"
							) {
								const rolesToRemove_restaurant = {
									"roles.admin": arrayRemove(
										companyData_old.ownerUID,
									),
								};
								companyUpdate_batch.update(
									restaurantRef,
									rolesToRemove_restaurant,
								);
							}

							const rolesToAdd_restaurant = {
								"roles.viewer": arrayUnion(
									dataWithTimestamp_company.ownerUID,
								),
								"roles.admin": arrayUnion(
									dataWithTimestamp_company.ownerUID,
								),
							};
							companyUpdate_batch.update(
								restaurantRef,
								rolesToAdd_restaurant,
							);
						}

						const ownerDocRef_new = doc(
							this.firestore,
							"companies",
							companyId,
							"companyRoles",
							dataWithTimestamp_company.ownerUID,
						);

						const dataWithTimestamp_owner_new: UserCompanyRoles = {
							role: "owner",
							email: dataWithTimestamp_company.ownerEmail,
							createdAt: serverTimestamp(),
							updatedAt: serverTimestamp(),
						};

						companyUpdate_batch.set(
							ownerDocRef_new,
							dataWithTimestamp_owner_new,
						);

						const ownerDocRef_old =
							companyData_old.ownerUID &&
							doc(
								this.firestore,
								"companies",
								companyId,
								"companyRoles",
								companyData_old.ownerUID,
							);

						const rolesToRemove = {
							"roles.viewer": arrayRemove(
								companyData_old.ownerUID!,
							),
							"roles.admin": arrayRemove(
								companyData_old.ownerUID,
							),
						};
						companyUpdate_batch.update(
							companyDocRef,
							rolesToRemove,
						);

						dataWithTimestamp_company.roles = {
							viewer: arrayUnion(
								dataWithTimestamp_company.ownerUID,
							),
							admin: arrayUnion(
								dataWithTimestamp_company.ownerUID,
							),
						};

						if (ownerDocRef_old) {
							companyUpdate_batch.delete(ownerDocRef_old);
						}
					}
				}
			}

			if (directlyUpdateCompany) {
				companyUpdate_batch.update(
					companyDocRef,
					dataWithTimestamp_company,
				);
			}

			return companyUpdate_batch.commit().then(
				() => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to update Company with docId <${companyId}>. The error received is:`,
						error,
					);
					if (dataWithTimestamp_company.logoUrl) {
						await this.photosProcessingService.deletePicture(
							`images/companyLogoPhotos/${companyId}`,
						); // Delete Company logo when the User Update fails;
					}
					return false;
				},
			);
		});
	}

	async deleteCompany(docId: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const restaurantsWithThisCompanyAsParent =
				await this.firestoreShared.getDocumentsByKeyAndValue(
					"restaurants",
					"parentCompanyUID",
					docId,
				);

			if (
				Array.isArray(restaurantsWithThisCompanyAsParent) &&
				restaurantsWithThisCompanyAsParent.length > 0
			) {
				console.error(
					`Company with uid ${docId} cannot be deleted because there are ${restaurantsWithThisCompanyAsParent.length} restaurants beneath it`,
				);
				return false;
			}

			const uId = this.authService.userId();

			const companyData: Company | null = await this.getCompany(
				uId,
				docId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to delete Company with docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			});
			if (!companyData) return false;

			const deleteCompany_batch = writeBatch(this.firestore);

			const companyDocRef = doc(this.firestore, "companies", docId);
			deleteCompany_batch.delete(companyDocRef);

			const EIKDocRef = doc(
				this.firestore,
				"companiesEIK",
				companyData.EIK!,
			);
			deleteCompany_batch.delete(EIKDocRef);

			const companyNameDocRef = doc(
				this.firestore,
				"companiesNames",
				companyData.name,
			);
			deleteCompany_batch.delete(companyNameDocRef);

			const companyRolesColRef = collection(
				this.firestore,
				"companies",
				docId,
				"companyRoles",
			);
			const companyRolesSnap = await getDocs(companyRolesColRef);
			companyRolesSnap.docs.forEach((d) =>
				deleteCompany_batch.delete(d.ref),
			);

			return await deleteCompany_batch.commit().then(
				async () => {
					await this.photosProcessingService.deletePicture(
						`images/companyLogoPhotos/${docId}`,
					); // Delete Company logo
					return true;
				},
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to delete Company with docId <${docId}>. The error received is:`,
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

			const companyData: Company | null = await this.getCompany(
				uId,
				docId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to approvePendingReview for Company with docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			});

			const approvePendingReviewCompany_batch = writeBatch(
				this.firestore,
			);
			const companyDocRef = doc(this.firestore, "companies", docId);

			if (companyData?.status === "disabled_pendingReview") {
				const dataWithTimestamp_company = {
					status: "enabled",
					updatedAt: serverTimestamp(),
				};
				approvePendingReviewCompany_batch.update(
					companyDocRef,
					dataWithTimestamp_company,
				);
			} else {
				const companyDataFromPendingReview: Company =
					await this.getCompanyDataFromPendingReview(docId);

				delete (companyDataFromPendingReview as any).companyRef;
				delete (companyDataFromPendingReview as any).companyUID;

				const dataWithTimestamp_company = {
					...companyDataFromPendingReview,
					status: "enabled",
					updatedAt: serverTimestamp(),
				};

				approvePendingReviewCompany_batch.update(
					companyDocRef,
					dataWithTimestamp_company,
				);

				const companyPendingReviewDocRef = doc(
					this.firestore,
					"companiesPendingReviews",
					docId,
				);
				approvePendingReviewCompany_batch.delete(
					companyPendingReviewDocRef,
				);

				if (companyDataFromPendingReview.name) {
					const companyNamesDocumentsToDelete =
						await this.firestoreShared.getDocumentsByKeyAndValue(
							"companiesNames",
							"companyUID",
							docId,
							companyDataFromPendingReview.name,
						);
					companyNamesDocumentsToDelete.forEach((d: any) => {
						approvePendingReviewCompany_batch.delete(d.ref);
					});
				}

				if (companyDataFromPendingReview.EIK) {
					const companyEIKDocumentsToDelete =
						await this.firestoreShared.getDocumentsByKeyAndValue(
							"companiesEIK",
							"companyUID",
							docId,
							companyDataFromPendingReview.EIK,
						);
					companyEIKDocumentsToDelete.forEach((d: any) => {
						approvePendingReviewCompany_batch.delete(d.ref);
					});
				}
			}

			return await approvePendingReviewCompany_batch.commit().then(
				() => true,
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to Approve Pending Review for Company with docId <${docId}>. The error received is:`,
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

			const companyData: Company | null = await this.getCompany(
				uId,
				docId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to declinePendingReview for Company with docId <${docId}>. The error received is:`,
					error,
				);
				return null;
			});

			const dataWithTimestamp_company = {
				status: "enabled",
				// updatedAt: serverTimestamp(),
			};

			const declinePendingReviewCompany_batch = writeBatch(
				this.firestore,
			);
			const companyDocRef = doc(this.firestore, "companies", docId);

			if (companyData?.status === "disabled_pendingReview") {
				// To add conditions here and add more statuses
				return await this.deleteCompany(docId);
			} else {
				declinePendingReviewCompany_batch.update(
					companyDocRef,
					dataWithTimestamp_company,
				);

				const companyPendingReviewDocRef = doc(
					this.firestore,
					"companiesPendingReviews",
					docId,
				);
				declinePendingReviewCompany_batch.delete(
					companyPendingReviewDocRef,
				);

				if (!companyData) return false; // Guard against null companyData

				const companyNamesDocumentsToDelete =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"companiesNames",
						"companyUID",
						docId,
						companyData.name,
					);
				companyNamesDocumentsToDelete.forEach((d: any) => {
					declinePendingReviewCompany_batch.delete(d.ref);
				});

				const companyEIKDocumentsToDelete =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"companiesEIK",
						"companyUID",
						docId,
						companyData.EIK,
					);
				companyEIKDocumentsToDelete.forEach((d: any) => {
					declinePendingReviewCompany_batch.delete(d.ref);
				});
			}

			return await declinePendingReviewCompany_batch.commit().then(
				() => true,
				(error) => {
					this.loggingService.error(
						`User with UID <${uId}> is trying to Approve Pending Review for Company with docId <${docId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async getCompanyDataFromPendingReview(docId: string): Promise<Company> {
		return runInInjectionContext(this.injector, async () => {
			const snap = await getDoc(
				doc(this.firestore, "companiesPendingReviews", docId),
			);
			const companyDataFromPendingReview = snap.data() as Company;

			delete (companyDataFromPendingReview as any).companyRef;
			delete (companyDataFromPendingReview as any).companyUID;
			return companyDataFromPendingReview;
		});
	}

	async getCompanyUser(companyId: string, userId: string): Promise<any> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();
			try {
				const snap = await getDoc(
					doc(
						this.firestore,
						"companies",
						companyId,
						"companyRoles",
						userId,
					),
				);
				return snap.data();
			} catch (error) {
				this.loggingService.error(
					`getCompanyUser failed. User with UID <${uId}> is trying to access <${location.href}> or docId <companies/${companyId}/companyRoles/${userId}>. The error received is:`,
					error,
				);
				return null;
			}
		});
	}

	async createCompanyUser(
		companyId: string,
		companyUserData: CompanyUsers,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const ownerUserData =
				(await this.restaurantAndCompanyService.getOwnerData(
					companyUserData,
				)) as UserUIDandDocument | false;
			if (!ownerUserData) return false;

			const dataWithTimestamp_companyRoles: UserCompanyRoles = {
				...companyUserData,
				createdAt: serverTimestamp(),
				updatedAt: serverTimestamp(),
			};

			// Modular batch
			const companyUserCreate_batch = writeBatch(this.firestore);

			// Modular refs
			const companyDocRef = doc(this.firestore, "companies", companyId);

			const companyRolesDocRef = doc(
				this.firestore,
				"companies",
				companyId,
				"companyRoles",
				ownerUserData.documentUpdateData.ownerUID!,
			);

			// Update company roles arrays
			if (companyUserData["role"] === "admin") {
				const rolesToAdd_company = {
					"roles.admin": arrayUnion(
						ownerUserData.documentUpdateData.ownerUID,
					),
					"roles.viewer": arrayUnion(
						ownerUserData.documentUpdateData.ownerUID,
					),
				};
				companyUserCreate_batch.update(
					companyDocRef,
					rolesToAdd_company,
				);
			} else {
				const rolesToAdd_company = {
					"roles.viewer": arrayUnion(
						ownerUserData.documentUpdateData.ownerUID,
					),
				};
				companyUserCreate_batch.update(
					companyDocRef,
					rolesToAdd_company,
				);
			}

			// Create the companyRoles/<uid> document
			companyUserCreate_batch.set(
				companyRolesDocRef,
				dataWithTimestamp_companyRoles,
			);

			// Add the view/admin access to each restaurant of the company as well
			const companyData: any = await this.getCompany(
				uId ?? "",
				companyId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to create new Company with docId <${companyId}>. The error received is:`,
					error,
				);
				return false;
			});

			if (!companyData) return false;

			for (
				let i = 0;
				i < (companyData.restaurantsRef?.length ?? 0);
				i++
			) {
				const restaurantRef = companyData.restaurantsRef[
					i
				] as DocumentReference<DocumentData>;

				const newUserAddedAsRestaurantAdminSnap =
					await runInInjectionContext(this.injector, () =>
						getDoc(
							doc(
								this.firestore,
								"restaurants",
								restaurantRef.id,
								"restaurantRoles",
								ownerUserData.documentUpdateData.ownerUID!,
							),
						),
					);
				const newUserAddedAsRestaurantAdmin =
					newUserAddedAsRestaurantAdminSnap.data() as
						| { role?: string }
						| undefined;

				if (!newUserAddedAsRestaurantAdmin) {
					if (companyUserData["role"] === "admin") {
						const rolesToAdd_restaurant = {
							"roles.admin": arrayUnion(
								ownerUserData.documentUpdateData.ownerUID,
							),
							"roles.viewer": arrayUnion(
								ownerUserData.documentUpdateData.ownerUID,
							),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToAdd_restaurant,
						);
					} else {
						const rolesToAdd_restaurant = {
							"roles.viewer": arrayUnion(
								ownerUserData.documentUpdateData.ownerUID,
							),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToAdd_restaurant,
						);
					}
				} else if (
					// Preserve original logic (note: original used "||", which is always true unless role is both 'admin' and 'owner')
					newUserAddedAsRestaurantAdmin["role"] !== "admin" &&
					newUserAddedAsRestaurantAdmin["role"] !== "owner"
				) {
					const rolesToAdd_restaurant = {
						"roles.admin": arrayUnion(
							ownerUserData.documentUpdateData.ownerUID,
						),
					};
					companyUserCreate_batch.update(
						restaurantRef,
						rolesToAdd_restaurant,
					);
				}
			}

			return await companyUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Company User not created. User with UID <${uId}> is trying to create new Company User with email <${companyUserData.email}> for company <${companyId}>. The error received is:`,
						error,
					);
					return false;
				},
			);
		});
	}

	async updateCompanyUser(
		companyId: string,
		userId: string,
		companyUserData: CompanyUsers,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const dataWithTimestamp_companyRoles: UserCompanyRoles = {
				...companyUserData,
				updatedAt: serverTimestamp(),
			};

			const companyUserCreate_batch = writeBatch(this.firestore);

			const companyDocRef = doc(this.firestore, "companies", companyId);

			const companyRolesDocRef = doc(
				this.firestore,
				"companies",
				companyId,
				"companyRoles",
				userId,
			);

			if (companyUserData["role"] === "admin") {
				const rolesToAdd_company = {
					"roles.admin": arrayUnion(userId),
				};
				companyUserCreate_batch.update(
					companyDocRef,
					rolesToAdd_company,
				);
			} else {
				const rolesToAdd_company = {
					"roles.admin": arrayRemove(userId),
				};
				companyUserCreate_batch.update(
					companyDocRef,
					rolesToAdd_company,
				);
			}

			// Use set(..., { merge: true }) to avoid UpdateData<T> typing issues
			companyUserCreate_batch.set(
				companyRolesDocRef,
				dataWithTimestamp_companyRoles as DocumentData,
				{ merge: true },
			);

			// Add the view and admin access to the Restaurants as well
			const companyData: any = await this.getCompany(
				uId ?? "",
				companyId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to create new Company with docId <${companyId}>. The error received is:`,
					error,
				);
				return false;
			});

			if (!companyData) return false;

			for (
				let i = 0;
				i < (companyData.restaurantsRef?.length ?? 0);
				i++
			) {
				const restaurantRef = companyData.restaurantsRef[
					i
				] as DocumentReference<DocumentData>;

				const newUserAddedAsRestaurantAdminSnap =
					await runInInjectionContext(this.injector, () =>
						getDoc(
							doc(
								this.firestore,
								"restaurants",
								restaurantRef.id,
								"restaurantRoles",
								userId,
							),
						),
					);
				const newUserAddedAsRestaurantAdmin =
					newUserAddedAsRestaurantAdminSnap.data() as
						| { role?: string }
						| undefined;

				if (!newUserAddedAsRestaurantAdmin) {
					if (companyUserData["role"] === "admin") {
						const rolesToAdd_restaurant = {
							"roles.admin": arrayUnion(userId),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToAdd_restaurant,
						);
					} else {
						const rolesToAdd_restaurant = {
							"roles.admin": arrayRemove(userId),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToAdd_restaurant,
						);
					}
				} else {
					// If the existing role is neither admin nor owner, add admin
					const role = newUserAddedAsRestaurantAdmin["role"] ?? "";
					if (role !== "admin" && role !== "owner") {
						const rolesToAdd_restaurant = {
							"roles.admin": arrayUnion(userId),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToAdd_restaurant,
						);
					}
				}
			}

			return await companyUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Company User not created. User with UID <${uId}> is trying to create new Company User with email <${companyUserData.email}> for company <${companyId}>. The error received is:`,
						error,
					);

					return false;
				},
			);
		});
	}

	async deleteCompanyUser(
		companyId: string,
		userId: string,
	): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const uId = this.authService.userId();

			const companyUserCreate_batch = writeBatch(this.firestore);

			const companyDocRef = doc(this.firestore, "companies", companyId);

			const companyRolesDocRef = doc(
				this.firestore,
				"companies",
				companyId,
				"companyRoles",
				userId,
			);

			const rolesToRemove_company = {
				"roles.viewer": arrayRemove(userId),
				"roles.admin": arrayRemove(userId),
			};
			companyUserCreate_batch.update(
				companyDocRef,
				rolesToRemove_company,
			);

			companyUserCreate_batch.delete(companyRolesDocRef);

			// Add the view and admin access to the Restaurants as well
			const companyData: any = await this.getCompany(
				uId ?? "",
				companyId,
			).catch((error) => {
				this.loggingService.error(
					`Company details not gathered. User with UID <${uId}> is trying to delete Company with docId <${companyId}>. The error received is:`,
					error,
				);
				return false;
			});

			if (!companyData) return false;

			for (
				let i = 0;
				i < (companyData.restaurantsRef?.length ?? 0);
				i++
			) {
				const restaurantRef = companyData.restaurantsRef[
					i
				] as DocumentReference<DocumentData>;

				// Preserve original behavior: check roles doc for companyData.ownerUID
				const newUserAddedAsRestaurantAdminSnap =
					await runInInjectionContext(this.injector, () =>
						getDoc(
							doc(
								this.firestore,
								"restaurants",
								restaurantRef.id,
								"restaurantRoles",
								companyData.ownerUID,
							),
						),
					);
				const newUserAddedAsRestaurantAdmin: any =
					newUserAddedAsRestaurantAdminSnap.data() as
						| { role?: string }
						| undefined;

				if (newUserAddedAsRestaurantAdmin) {
					const rolesToRemove_restaurant = {
						"roles.viewer": arrayRemove(userId),
						"roles.admin": arrayRemove(userId),
					};
					companyUserCreate_batch.update(
						restaurantRef,
						rolesToRemove_restaurant,
					);
				} else {
					// If the (checked) role is neither admin nor owner, remove admin for the target user
					const role = newUserAddedAsRestaurantAdmin?.role ?? "";
					if (role !== "admin" && role !== "owner") {
						const rolesToRemove_restaurant = {
							"roles.admin": arrayRemove(userId),
						};
						companyUserCreate_batch.update(
							restaurantRef,
							rolesToRemove_restaurant,
						);
					}
				}
			}

			return await companyUserCreate_batch.commit().then(
				async () => {
					return true;
				},
				async (error) => {
					this.loggingService.error(
						`Company User not deleted. User with UID <${uId}> is trying to delete Company User with uid <${userId}> for company <${companyId}>. The error received is:`,
						error,
					);

					return false;
				},
			);
		});
	}
}
