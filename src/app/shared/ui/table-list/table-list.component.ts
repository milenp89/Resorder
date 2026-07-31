import {
	Component,
	ViewChild,
	ChangeDetectionStrategy,
	input,
	output,
	computed,
	AfterViewInit,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router, RouterModule } from "@angular/router";
import { FormGroup } from "@angular/forms";

import { MatTableModule } from "@angular/material/table";
import { MatTableDataSource } from "@angular/material/table";
import {
	MatPaginator,
	MatPaginatorModule,
	PageEvent,
} from "@angular/material/paginator";
import { MatSort, MatSortModule, Sort } from "@angular/material/sort";
import { MatMenuModule } from "@angular/material/menu";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatExpansionModule } from "@angular/material/expansion";
import { FlexLayoutModule } from "@ngbracket/ngx-layout";

import { OrderByDirection } from "firebase/firestore";
import { Columns, Item, User } from "@shared/models/index.models";
import { NgxSpinnerService } from "ngx-spinner";
import { NotificationService } from "@core/services/notification.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";

// Accept array/object/strings for robustness
type ColumnLike = Columns | string;
type ColumnsInput =
	| ReadonlyArray<ColumnLike>
	| ColumnLike[]
	| Record<string, ColumnLike>;

function isValidColumn(value: any): value is Columns {
	return (
		value &&
		typeof value === "object" &&
		typeof value.field === "string" &&
		value.field.trim().length > 0
	);
}

function coerceToColumn(value: ColumnLike): Columns | null {
	if (typeof value === "string") {
		const f = value.trim();
		if (!f) return null;
		return {
			field: f,
			header: value,
			sort: true,
			hidden: false,
		} as Columns;
	}
	if (isValidColumn(value)) {
		return { ...value, field: value.field.trim() };
	}
	return null;
}

@Component({
	selector: "app-table-list-shared",
	templateUrl: "./table-list.component.html",
	styleUrls: ["./table-list.component.scss"],
	imports: [
		CommonModule,
		RouterModule,
		FlexLayoutModule,
		MatTableModule,
		MatSortModule,
		MatPaginatorModule,
		MatMenuModule,
		MatButtonModule,
		MatIconModule,
		MatExpansionModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableListComponent implements AfterViewInit {
	constructor(
		private router: Router,
		private firestoreShared: FirestoreSharedService,
		private spinnerService: NgxSpinnerService,
		private notificationService: NotificationService,
		public helperFunctions: HelperFunctionsService,
	) {}

	isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");
	adminPath: string = this.isAdminEndpoint ? "/admin" : "";

	entityToFetch: string = this.router.url.split("?")[0].split("/")[
		this.router.url.split("/").length - 1
	];

	isRestaurantItem: boolean =
		this.router.url.split("restaurants/").length === 2;

	pageSizeOptions = [5, 10, 25];

	sortEvent!: Sort;

	pageIndex: number = 0;
	pageSize: number = 5;
	paginatorLength: number = this.pageSize;
	sortKey: string = "createdAt";
	sortDirection: OrderByDirection = "desc";

	moreResultsToFetch: boolean = true;

	hidePageSize: boolean = false;
	showPageSizeOptions: boolean = true;
	showFirstLastButtons: boolean = false;
	disabled: boolean = false;

	dataSource: MatTableDataSource<any> = new MatTableDataSource();

	entityToCompareById!: string;
	entityToCompareById_data!: any;

	@ViewChild(MatPaginator) paginator?: MatPaginator;
	@ViewChild(MatSort) sort?: MatSort;

	// Signal-based inputs
	componentType = input.required<string>();
	columns = input<ColumnsInput>([]);
	filterForm = input.required<FormGroup>();

	normalizedColumns = computed<Columns[]>(() => {
		const raw = this.columns();
		let list: ColumnLike[] = [];

		if (Array.isArray(raw)) {
			list = raw;
		} else if (raw && typeof raw === "object") {
			list = Object.values(raw);
		}

		const seen = new Set<string>();
		const result: Columns[] = [];
		for (const item of list) {
			const col = coerceToColumn(item);
			if (!col) continue;
			const field = col.field;
			if (seen.has(field)) continue;
			seen.add(field);
			result.push(col);
		}
		return result;
	});

	headers = computed<string[]>(() =>
		this.normalizedColumns()
			.filter((c) => !c.hidden)
			.map((c) => c.field),
	);

	ngOnInit(): void {
		this.dataSource = new MatTableDataSource();
	}

	ngAfterViewInit(): void {
		// Link paginator/sort when available; do not set sort.active/direction here
		if (this.paginator) {
			this.dataSource.paginator = this.paginator;
		}
		if (this.sort) {
			this.dataSource.sort = this.sort;
			// Initial sort is provided by the template via [matSortActive] and [matSortDirection]
		}
	}

	handleSortDataEvent(sortEvent: Sort) {
		this.sortEvent = sortEvent;
		if (this.sortEvent?.active) {
			if (this.sortEvent.active !== "index") {
				if (this.sortEvent.active === "place") {
					this.sortKey = "place";
				} else if (this.sortEvent.active === "createdAt") {
					this.sortKey = "createdAt";
				} else if (this.sortEvent.active === "updatedAt") {
					this.sortKey = "updatedAt";
				} else {
					this.sortKey = this.sortEvent.active;
				}
				this.sortDirection = this.sortEvent
					.direction as OrderByDirection;
			}
		} else {
			this.sortKey = "createdAt";
		}
	}

	handlePaginatorEvent(paginationEvent: PageEvent) {
		if (
			paginationEvent.pageSize !== this.pageSize &&
			this.moreResultsToFetch
		) {
			if (paginationEvent.pageSize > this.pageSize) {
				this.pageSize = paginationEvent.pageSize;

				const lastRow_doc =
					this.dataSource.data[this.dataSource.data.length - 1]?.[
						"doc"
					];

				const resultsToFetch =
					paginationEvent.pageSize * (paginationEvent.pageIndex + 1) -
					this.dataSource.data.length;

				this.getEntities(lastRow_doc, resultsToFetch);
			}

			this.pageSize = paginationEvent.pageSize;
		}

		if (paginationEvent.pageIndex !== this.pageIndex) {
			if (
				paginationEvent.pageIndex > this.pageIndex &&
				this.moreResultsToFetch
			) {
				const lastRow_doc =
					this.dataSource.data[this.dataSource.data.length - 1]?.[
						"doc"
					];
				this.getEntities(lastRow_doc);
			}

			this.pageIndex = paginationEvent.pageIndex;
		}
	}

	public refreshOnDemand() {
		this.spinnerService.show();

		const form = this.filterForm();
		if (form) {
			const fc = form.get("filterColumn")?.value;
			if (
				fc === "status" ||
				fc === "gender" ||
				fc === "useParentItem" ||
				fc === "role"
			) {
				form.get("filterOperation")?.setValue("equal");
			}
		}

		this.dataSource = new MatTableDataSource();
		this.pageIndex = 0;
		this.paginatorLength = this.pageSize;
		this.moreResultsToFetch = true;
		this.getEntities();
	}

	getEntities = async (
		startAfter: unknown = "",
		resultsCountToFetchRequested: number = 0,
		addToDataSource: boolean = true,
	) => {
		const resultsCountToFetch: number =
			this.dataSource.data.length === 0
				? this.pageSize * 2 + resultsCountToFetchRequested
				: this.pageSize + resultsCountToFetchRequested;

		let filterOnlyForCurrentUser: string = "";
		if (!this.isAdminEndpoint && this.entityToFetch !== "users") {
			const userId: string = localStorage.getItem("user")
				? JSON.parse(localStorage.getItem("user")!).uid
				: "";
			filterOnlyForCurrentUser = userId;
		}

		if (this.entityToFetch === "company-users") {
			this.entityToFetch = `companies/${
				this.router.url.split("?")[0].split("/")[
					this.router.url.split("/").length - 2
				]
			}/companyRoles`;
		} else if (this.entityToFetch === "restaurant-users") {
			this.entityToFetch = `restaurants/${
				this.router.url.split("?")[0].split("/")[
					this.router.url.split("/").length - 2
				]
			}/restaurantRoles`;
		} else if (this.entityToFetch === "items") {
			this.entityToFetch = "generalItems";
		} else if (this.entityToFetch === "restaurant-items") {
			this.entityToFetch = `restaurants/${
				this.router.url.split("?")[0].split("/")[
					this.router.url.split("/").length - 2
				]
			}/restaurantItems`;
		} else if (this.entityToFetch === "restaurant-tables") {
			this.entityToFetch = `restaurants/${
				this.router.url.split("?")[0].split("/")[
					this.router.url.split("/").length - 2
				]
			}/restaurantTables`;
		}

		const form = this.filterForm();
		const filterValues = form ? { ...form.value } : {};

		const results = await this.firestoreShared
			.getDocumentsWithFilters(
				this.entityToFetch,
				startAfter as any,
				resultsCountToFetch,
				this.sortKey,
				this.sortDirection,
				filterValues,
				filterOnlyForCurrentUser,
			)
			.catch((error: Error): any[] => {
				console.error(
					`The entities cannot be loaded. The error is:`,
					error,
				);
				this.notificationService.warn(
					"Таблицата с данни не може да бъдат заредени",
				);
				return [];
			});

		if (addToDataSource) {
			if (results && results.length > 0) {
				for (let resIndex = 0; resIndex < results.length; resIndex++) {
					const result = results[resIndex];
					let itemToAdd = result;

					if (result.useParentItem && result.parentItemRef) {
						const parentItemData =
							(await this.firestoreShared.getDocumentByRef(
								result.parentItemRef,
							)) as unknown as Item;

						parentItemData.createdAt = itemToAdd.createdAt;
						parentItemData.updatedAt = itemToAdd.updatedAt;
						parentItemData.parentItemId = itemToAdd.parentItemId;
						parentItemData.useParentItem = itemToAdd.useParentItem;
						parentItemData.parentItemRef = itemToAdd.parentItemRef;
						parentItemData.price = itemToAdd.price;
						parentItemData.quantity = itemToAdd.quantity;
						parentItemData.doc = itemToAdd.doc;

						itemToAdd = { ...parentItemData };
					}

					const resultsAdjusted = {
						...itemToAdd,
						...{ index: this.dataSource.data.length + 1 },
					};

					this.dataSource.data.push(resultsAdjusted);
				}

				this.dataSource._updateChangeSubscription();

				// Safely link paginator/sort if available; do not set sort.active/direction here
				if (
					this.paginator &&
					this.dataSource.paginator !== this.paginator
				) {
					this.dataSource.paginator = this.paginator;
				}
				if (this.sort && this.dataSource.sort !== this.sort) {
					this.dataSource.sort = this.sort;
				}

				if (results.length < resultsCountToFetch) {
					this.moreResultsToFetch = false;
				}
			} else {
				this.moreResultsToFetch = false;
			}

			this.paginatorLength = this.dataSource.data.length;
		}

		this.paginatorLength = this.dataSource.data.length;
		this.spinnerService.hide();

		return results;
	};

	constructActionButtonImage(element: any) {
		const compType = this.componentType();
		switch (compType) {
			case "Company":
				return element.logoUrl || "/assets/dummy-company-logo.png";
			case "Users":
				return this._getUserProfileImageUrl(element);
			case "Restaurant":
				return element.logoUrl || "/assets/dummy-restaurant-logo.png";
			case "Company Users":
			case "Restaurant Users":
				return "/assets/dummy-user-profile-picture.png";
			case "Items":
				return element.imageUrl || "/assets/dummy-item.png";
			default:
				// Fallback for any unknown types.
				return "/assets/default-image.png";
		}
	}


	onImageError(event: Event): void {
		const img = event.target as HTMLImageElement;

		img.onerror = null;

		switch (this.componentType()) {
			case "Company":
				img.src = "/assets/dummy-company-logo.png";
				break;

			case "Restaurant":
				img.src = "/assets/dummy-restaurant-logo.png";
				break;

			case "Items":
				img.src = "/assets/dummy-item.png";
				break;

			default:
				img.src = "/assets/dummy-user-profile-picture.png";
				break;
		}
	}

	/* NEW: Private helper to determine the correct profile image URL for a user.
	 * This logic is now aligned with the profile-personal-details-view component.
	 * @param user The user data object from the table row.
	 * @returns The URL of the image to display.
	 */
	private _getUserProfileImageUrl(user: User): string {
		// Priority 1: User has chosen to use their custom uploaded photo, and it exists.
		if (user.useUserAttachedPhoto && user.userAttachedPhotoURL) {
			return user.userAttachedPhotoURL;
		}

		// Priority 2: User has NOT chosen their custom photo, but has one from a social provider.
		if (user.providerPhotoURL) {
			return user.providerPhotoURL;
		}

		// Priority 3: User does NOT have image from Social Provider and has manually attached image.
		if (user.userAttachedPhotoURL) {
			return user.userAttachedPhotoURL;
		}

		// Priority 4: Fallback to a default dummy image if no other image is available.
		return "/assets/dummy-user-profile-picture.png";
	}
	editEntity = output<any>();
	deleteEntity = output<any>();
	adjustPrice = output<any>();
	adjustQuantity = output<any>();
	showDifferencesById = output<string | void>();
	approvePendingReview = output<any>();
	declinePendingReview = output<any>();
	viewUsers = output<any>();
	viewTables = output<any>();
	viewItems = output<any>();
	editUserRole = output<any>();
	removeUserRole = output<any>();
}
