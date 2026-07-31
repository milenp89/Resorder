import {
	Component,
	signal,
	Signal,
	ViewChild,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Location } from "@angular/common";
import { RestaurantsService } from "../../services/restaurants.service";
import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import {
	concatMap,
	filter,
	from,
	Subscription,
	switchMap,
	take,
	tap,
} from "rxjs";
import { ActivatedRoute, Params, Router } from "@angular/router";
import {
	Columns,
	KeyAndValue,
	Restaurant,
	SharedData,
} from "@shared/models/index.models";

import columnsJson from "./restaurants_columns.json";

import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { QueryDocumentSnapshot } from "@angular/fire/firestore";

import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";
import { StateService } from "@core/services/state.service";
import { NgxSpinnerComponent, NgxSpinnerModule } from "ngx-spinner";

@Component({
	selector: "app-restaurants-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		NgxSpinnerComponent,
		FilterComponent,
		TableListComponent,
		NgxSpinnerModule,
	],
})
export class RestaurantsViewComponent {
	constructor(
		private restaurantService: RestaurantsService,
		private dialogService: DialogService,
		private notificationService: NotificationService,
		private router: Router,
		public helperFunctions: HelperFunctionsService,
		private stateService: StateService,
		private activatedRoute: ActivatedRoute,
		private _location: Location,
	) {}

	readonly componentType: string = "Restaurant";
	readonly newRestaurantText: string = "Нов Ресторант";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	subscriptions: Subscription[] = [];

	parentCompanyName_keyValuePair: KeyAndValue = {};

	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;

	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	// emailFilter = new FormControl(); // https://stackblitz.com/edit/angular-material-datatable-multi-column-filter-zwww9k?file=app%2Ftable-filtering-example.html,app%2Ftable-filtering-example.ts
	// https://stackblitz.com/edit/material-table-column-search?file=src%2Fapp%2Fapp.component.ts
	// https://stackblitz.com/edit/angular-material-table-multiple-filter-df42cw?file=app%2Fapp.component.ts

	ngOnInit(): void {
		this.stateService.setData({ matCardTitle: "Преглед на ресторантите" });

		this.activatedRoute.queryParams
			.pipe(take(1))
			.subscribe((params: Params) => {
				const parentCompanyName = params["parentCompanyName"] as
					| string
					| undefined;
				if (parentCompanyName) {
					this.parentCompanyName_keyValuePair = {
						key: "parentCompanyName",
						value: parentCompanyName,
					};
					this._location.replaceState(this.router.url.split("?")[0]);
				} else {
					this.parentCompanyName_keyValuePair = {};
				}
			});
	}

	ngAfterViewInit(): void {
		this.tableListComponent.refreshOnDemand();
	}

	newRestaurant() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editRestaurant = (docSnap: QueryDocumentSnapshot<Restaurant>) => {
		const docId = docSnap.id; // id is a string
		this.router.navigate([this.router.url.split("?")[0], docId, "edit"]);
		return true;
	};

	deleteRestaurant(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id; // id is a string
		const { name: restaurantName } = docSnap.data(); // typed, no index-signature warning

		const firstMsg = `Изтрий ресторант ${restaurantName} и всички свързани с него данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете всичко за ресторант ${restaurantName}?`;

		const sub = this.dialogService
			.openConfirmDialog(firstMsg)
			.afterClosed()
			.pipe(
				take(1),
				// res is boolean | undefined -> keep only true
				filter((res): res is true => res === true),
				// Ask the second confirmation
				concatMap(() =>
					this.dialogService
						.openConfirmDialog(secondMsg)
						.afterClosed(),
				),
				take(1),
				filter((res): res is true => res === true),
				// Call the async delete and convert Promise<boolean> to Observable<boolean>
				switchMap(() =>
					from(this.restaurantService.deleteRestaurant(docId)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Ресторант ${restaurantName} беше изтрит успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Ресторант ${restaurantName} не беше изтрит.`,
						);
					}
				}),
			)
			.subscribe();

		this.subscriptions.push(sub);
		return true;
	}

	async approvePendingReview(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id; // id is a string
		const { name: restaurantName } = docSnap.data(); // typed, no index-signature warning
		const { status: restaurantStatus } = docSnap.data(); // typed, no index-signature warning

		const confirmMsg = `Потвърди промяната на статуса на ресторант ${restaurantName} +
						от ${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна`;

		const sub = this.dialogService
			.openConfirmDialog(confirmMsg)
			.afterClosed()
			.pipe(
				// afterClosed() emits boolean | undefined → keep only true and take one emission
				take(1),
				filter((res): res is true => res === true),

				// Call the async service; wrap Promise<boolean> with from(...)
				switchMap(() =>
					from(this.restaurantService.approvePendingReview(docId)),
				),

				// Handle the result
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Статуса на ресторант ${restaurantName} беше променен успешно от +
	${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна`,
						);
						this.tableListComponent.entityToCompareById = "";
						this.tableListComponent.entityToCompareById_data =
							{} as Restaurant;
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Статуса на ресторант ${restaurantName} не беше променен от +
	${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна`,
						);
					}
				}),
			)
			.subscribe();

		this.subscriptions.push(sub);

		return true;
	}
	declinePendingReview(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id;
		const { name: restaurantName, status: restaurantStatus } =
			docSnap.data();

		const confirmMsg = `Откажи промяната на статуса на ресторант ${restaurantName} +
				от ${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна`;

		const sub = this.dialogService
			.openConfirmDialog(confirmMsg)
			.afterClosed()
			.pipe(
				take(1),
				// afterClosed() => boolean | undefined; keep only true
				filter((res): res is true => res === true),

				// Call the async service; convert Promise<boolean> to Observable<boolean>
				switchMap(() =>
					from(this.restaurantService.declinePendingReview(docId)),
				),

				// Handle result
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Промяната на статуса на ресторант ${restaurantName} от ` +
								`${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна беше отказана успешно`,
						);
						this.tableListComponent.entityToCompareById = "";
						this.tableListComponent.entityToCompareById_data =
							{} as Restaurant;
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Промяната на статуса на ресторант ${restaurantName} от ` +
								`${this.helperFunctions.constructStatusText(restaurantStatus)} на Активна не беше отказана`,
						);
					}
				}),
			)
			.subscribe();

		this.subscriptions.push(sub);
		return true;
	}

	async getRestaurantDataDifferencesById(restaurantId: string = "") {
		this.tableListComponent.entityToCompareById = restaurantId;
		if (restaurantId) {
			this.tableListComponent.entityToCompareById_data =
				await this.restaurantService.getDataFromPendingReview(
					restaurantId,
				);
			delete this.tableListComponent.entityToCompareById_data.createdAt;
		} else {
			this.tableListComponent.entityToCompareById_data = {};
		}
	}

	viewRestaurantUsers(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id; // id is a string
		this.router.navigate([
			this.router.url.split("?")[0],
			docId,
			"restaurant-users",
		]);
	}

	viewRestaurantItems(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id; // id is a string
		this.router.navigate([
			this.router.url.split("?")[0],
			docId,
			"restaurant-items",
		]);
	}

	viewRestarutantTables(docSnap: QueryDocumentSnapshot<Restaurant>) {
		const docId = docSnap.id; // id is a string
		this.router.navigate([
			this.router.url.split("?")[0],
			docId,
			"restaurant-tables",
		]);
	}
	ngOnDestroy() {
		this.subscriptions.forEach((subscription) =>
			subscription.unsubscribe(),
		);
		this.stateService.setData(new SharedData());
	}
}
