import {
	Component,
	ViewChild,
	OnInit,
	AfterViewInit,
	OnDestroy,
	inject,
	DestroyRef,
	signal,
	computed,
	effect,
	Signal,
	ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { concatMap, filter, from, switchMap, take, tap } from "rxjs";

import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import { RestaurantsService } from "../../../services/restaurants.service";
import { Columns, SharedData } from "@shared/models/index.models";
import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";

import columnsJson from "./tables_columns.json";

import type { QueryDocumentSnapshot } from "firebase/firestore";
import { StateService } from "@core/services/state.service";
import { NgxSpinnerComponent } from "ngx-spinner";

@Component({
	selector: "app-restaurant-tables-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CommonModule,
		FilterComponent,
		TableListComponent,
		NgxSpinnerComponent,
	],
})
export class RestaurantsRestaurantTablesViewComponent
	implements OnInit, AfterViewInit, OnDestroy
{
	// Functional DI (Angular 21 best practice)
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	private readonly restaurantsService = inject(RestaurantsService);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly stateService = inject(StateService);
	private readonly destroyRef = inject(DestroyRef);

	// Signals for component state
	readonly componentType: string = "Restaurant Tables";
	readonly newTableText: string = "Нова маса";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	// Route-derived id with safe parsing (fixes pop() possibly undefined)
	readonly restaurantId: string =
		this.router.url
			.split("/restaurants/")
			.pop()
			?.split("/restaurant-tables")[0] ?? "";

	// Optional UI state
	readonly restaurantName = signal<string>("");
	readonly goBackTo = signal<string>("");

	// Page title reacts to restaurantName updates
	private readonly pageTitle = computed(
		() => `Управляване на масите в ресторант "${this.restaurantName()}`,
	);

	private readonly syncTitleEffect = effect(() => {
		this.stateService.setData({ matCardTitle: this.pageTitle() });
	});

	// ViewChildren with definite assignment to satisfy strict mode
	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;

	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	ngOnInit(): void {
		// If you later fetch restaurantName, set via this.restaurantName.set(...)
	}

	ngAfterViewInit(): void {
		this.tableListComponent.refreshOnDemand();
	}

	newTable() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editTable(docSnap: QueryDocumentSnapshot<{ name: string }>) {
		const docId = docSnap.id;
		this.router.navigate([this.router.url.split("?")[0], docId, "edit"]);
	}

	removeTable(docSnap: QueryDocumentSnapshot<{ name: string }>) {
		const docId = docSnap.id;
		const { name: tableName } = docSnap.data();

		const firstMsg = `Изтрий маса ${tableName}`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете маса ${tableName}?`;

		this.dialogService
			.openConfirmDialog(firstMsg)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				concatMap(() =>
					this.dialogService
						.openConfirmDialog(secondMsg)
						.afterClosed(),
				),
				take(1),
				filter((res): res is true => res === true),
				switchMap(() =>
					from(
						this.restaurantsService.deleteRestaurantTable(
							this.restaurantId,
							docId,
						),
					),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Маса ${tableName} беше изтрита успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Маса ${tableName} не беше изтрит.`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
