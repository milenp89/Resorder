import {
	Injectable,
	inject,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import {
	Firestore,
	DocumentReference,
	QueryConstraint,
	OrderByDirection,
	collection,
	doc,
	getDoc,
	getDocs,
	limit,
	orderBy,
	query,
	startAfter,
	where,
	documentId,
} from "@angular/fire/firestore";
import {
	FilterObject,
	FilterValue,
	User,
	UserUIDandDocument,
} from "@shared/models/index.models";
import { HelperFunctionsService } from "../utils/helper-functions.service";
import { LoggingService } from "./logging.service";

@Injectable({
	providedIn: "root",
})
export class FirestoreSharedService {
	// Functional DI (tree-shakeable)
	private readonly firestore = inject(Firestore);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly injector = inject(Injector);
	private readonly loggingService = inject(LoggingService);

	// Lazily computed admin-endpoint flag (router-free, SSR-safe)
	private get isAdminEndpoint(): boolean {
		try {
			return typeof window !== "undefined"
				? window.location.pathname.startsWith("/admin/")
				: false;
		} catch {
			return false;
		}
	}

	// Generic document-by-ref fetch
	async getDocumentByRef<T>(docRef: DocumentReference<T>): Promise<T | null> {
		return runInInjectionContext(this.injector, async () => {
			const snap = await getDoc(docRef);
			return snap.exists() ? (snap.data() as T) : null;
		});
	}

	// Fetch a document by its exact path
	async getDocumentByExactPath(path: string): Promise<any | null> {
		return runInInjectionContext(this.injector, async () => {
			const ref = doc(this.firestore, path);
			const snap = await getDoc(ref);
			if (snap.exists()) {
				return { ...snap.data(), ...{ doc: snap } };
			}
			return null;
		});
	}

	// Query documents by key/value (returns QueryDocumentSnapshots-like consumers expect)
	async getDocumentsByKeyAndValue(
		collectionName: string,
		key: string,
		value: string | null | undefined,
		ignoreDocumentByDocId: string | null = null,
		limitCount: number = 25,
	) {
		return runInInjectionContext(this.injector, async () => {
			let constraints: QueryConstraint[] = [
				where(key, "==", value!.trim()),
				limit(limitCount),
			];
			if (ignoreDocumentByDocId) {
				constraints = [
					where(key, "==", value!.trim()),
					where(documentId(), "!=", ignoreDocumentByDocId.trim()),
					limit(limitCount),
				];
			}
			const q = query(
				collection(this.firestore, collectionName),
				...constraints,
			);
			const qs = await getDocs(q);
			return qs.docs; // consumers expect .data(), .ref, .id
		});
	}

	// Check if a document name (doc id) is available; optionally return its data
	async checkIfDocumentByNameIsAvailable(
		collectionName: string,
		docNameToSearch: string,
		getDocData: boolean = false,
	) {
		return runInInjectionContext(this.injector, async () => {
			try {
				const q = query(
					collection(this.firestore, collectionName),
					where(documentId(), "==", docNameToSearch),
					limit(2),
				);
				const qs = await getDocs(q);
				const docs = qs.docs;

				if (getDocData) {
					if (docs.length) {
						return docs[0].data();
					}
					return {};
				}

				const nameIsAvailable = docs.length === 0;
				return nameIsAvailable;
			} catch (error) {
				this.loggingService.error(
					`checkIfDocumentByNameIsAvailable failed. Document with docId <${docNameToSearch}> in Collection <${collectionName}> was not searched because of an error:`,
					error,
				);
				return false;
			}
		});
	}

	// Get user by email; can return boolean or array of user data with attached doc snapshot
	async getUserByEmail(email: string, getData: boolean = false) {
		const ownerUserData = await this.getDocumentsWithFilters(
			"users",
			null,
			2,
			undefined,
			"asc",
			{
				filterColumn: "email",
				filterOperation: "equal",
				filterValue: email,
			},
		).catch((error): any => {
			this.loggingService.error(
				`Error retrieving user with email <${email}>. The error received is:`,
				error,
			);
			return getData ? [] : false;
		});

		return getData
			? ownerUserData
			: typeof ownerUserData !== "boolean" && ownerUserData.length === 1
				? true
				: false;
	}

	// Generic filtered collection query; returns array of { ...data, doc: QueryDocumentSnapshot }
	async getDocumentsWithFilters(
		collectionName: string,
		startAfterValue: string | null,
		limitCount: number = 5,
		sortKey: string = "createdAt",
		sortDirection: OrderByDirection = "desc",
		filterWhereOptions?: FilterObject,
		adminUserId: string | null = null,
	) {
		return runInInjectionContext(this.injector, async () => {
			const colRef = collection(this.firestore, collectionName);
			const constraints: QueryConstraint[] = [];
			// Track whether an orderBy() constraint has been added so
			// we can safely use startAfter()/startAt() without causing
			// Firestore warnings about missing ordering.
			let hasOrderBy = false;

			// Default sorting unless a startsWith filter is applied (which has its own orderBy)
			if (
				!filterWhereOptions ||
				filterWhereOptions.filterOperation !== "startsWith"
			) {
				constraints.push(orderBy(sortKey, sortDirection));
				hasOrderBy = true;
			}

			// Apply filtering using the discriminated union; presence of filterWhereOptions narrows the type
			if (filterWhereOptions) {
				switch (filterWhereOptions.filterOperation) {
					case "equal": {
						// Preserve original behavior: no orderBy for equal
						// For equality queries we clear existing constraints but
						// must not lose ordering if pagination (startAfterValue)
						// is requested. Keep track and re-add default orderBy
						// later if needed.
						constraints.length = 0;
						constraints.push(
							where(
								filterWhereOptions.filterColumn,
								"==",
								filterWhereOptions.filterValue as FilterValue,
							),
						);
						hasOrderBy = false;
						break;
					}
					case "startsWith": {
						const startVal = (
							filterWhereOptions.filterValue as string
						).trim();
						if (startVal) {
							const valueEndSearch = startVal.replace(
								/.$/,
								(c: string) =>
									String.fromCharCode(c.charCodeAt(0) + 1),
							);
							constraints.push(
								orderBy(
									filterWhereOptions.filterColumn,
									"desc",
								),
							);
							hasOrderBy = true;
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									">=",
									startVal,
								),
							);
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									"<",
									valueEndSearch,
								),
							);
						}
						break;
					}
					case "on":
					case "after":
					case "before": {
						const dateTs =
							this.helperFunctions.convertDateToFirestoreTimestamp(
								filterWhereOptions.filterValue as any,
							);
						constraints.push(
							orderBy(filterWhereOptions.filterColumn, "desc"),
						);
						hasOrderBy = true;

						if (filterWhereOptions.filterOperation === "on") {
							const baseDate = new Date(
								filterWhereOptions.filterValue as any,
							);
							const nextDay = new Date(baseDate);
							nextDay.setDate(nextDay.getDate() + 1);
							const nextDayTs =
								this.helperFunctions.convertDateToFirestoreTimestamp(
									nextDay.toUTCString(),
								);
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									">",
									dateTs,
								),
							);
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									"<",
									nextDayTs,
								),
							);
						} else if (
							filterWhereOptions.filterOperation === "after"
						) {
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									">=",
									dateTs,
								),
							);
						} else {
							constraints.push(
								where(
									filterWhereOptions.filterColumn,
									"<",
									dateTs,
								),
							);
						}
						break;
					}
				}
			}

			// Restrict by viewer role for admin lists (companies/restaurants)
			if (
				adminUserId &&
				(collectionName === "restaurants" ||
					collectionName === "companies")
			) {
				constraints.push(
					where("roles.viewer", "array-contains", adminUserId.trim()),
				);
			}

			if (startAfterValue) {
				// Ensure there's an orderBy in the query before using startAfter
				if (!hasOrderBy) {
					constraints.push(orderBy(sortKey, sortDirection));
					hasOrderBy = true;
				}
				constraints.push(startAfter(startAfterValue));
			}

			constraints.push(limit(limitCount));

			const q = query(colRef, ...constraints);
			const qs = await getDocs(q);

			const allResults: any[] = [];
			qs.docs.forEach((d) => {
				const resultObject = { ...d.data(), ...{ doc: d } };
				allResults.push(resultObject);
			});
			return allResults;
		});
	}
}
