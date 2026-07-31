import {
	Component,
	ViewChild,
	OnInit,
	AfterViewInit,
	OnDestroy,
	inject,
	ChangeDetectionStrategy,
	DestroyRef,
	signal,
	WritableSignal,
} from "@angular/core";
import { CommonModule, Location } from "@angular/common";
import { Router } from "@angular/router";
import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import {
	Columns,
	Item,
	KeyAndValue,
	Restaurant,
	SharedData,
} from "@shared/models/index.models";
import columnsJson from "./items_columns.json";
import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";
import { StateService } from "@core/services/state.service";
import { ItemsService } from "../../../services/items.service";
import { RestaurantsService } from "@features/restaurants/services/restaurants.service";
import { AuthService } from "@core/services/auth.service";
import { from } from "rxjs";
import { filter, take, concatMap, switchMap, tap } from "rxjs/operators";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { NgxSpinnerModule } from "ngx-spinner";

// Firestore modular types
import type { QueryDocumentSnapshot, DocumentData } from "firebase/firestore";

@Component({
	selector: "app-admin-items-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		TableListComponent,
		FilterComponent,
		NgxSpinnerModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminItemsViewComponent
	implements OnInit, AfterViewInit, OnDestroy
{
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	private readonly itemsService = inject(ItemsService);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly location = inject(Location);
	private readonly stateService = inject(StateService);
	private readonly restaurantsService = inject(RestaurantsService);
	private readonly authService = inject(AuthService);
	private readonly destroyRef = inject(DestroyRef);

	readonly componentType: string = "Items";
	readonly newItemText: string = "Нов Артикул";

	readonly isRestaurantItem: boolean =
		this.router.url.split("restaurants/").length === 2;
	readonly restaurantId: string = this.isRestaurantItem
		? this.router.url.split("restaurants/")[1].split("/")[0]
		: "";

	parentCompanyName_keyValuePair: KeyAndValue = {};

	// Columns as a signal so we can call .update(...)
	columns: WritableSignal<Columns[]> = signal(columnsJson as Columns[]);

	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;

	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	ngOnInit(): void {
		if (!this.isRestaurantItem) {
			this.columns.update((cols) =>
				cols.filter(
					(col) =>
						!(
							col.field === "useParentItem" ||
							col.field === "quantity"
						),
				),
			);
		}
		this.setTitleAndOthers();
	}

	ngAfterViewInit(): void {
		this.tableListComponent.refreshOnDemand();
	}

	async setTitleAndOthers() {
		const uId: string = this.authService.userId();

		if (this.restaurantId) {
			const restaurantData = (await this.restaurantsService.getRestaurant(
				uId,
				this.restaurantId!,
			)) as Restaurant | null;

			this.stateService.setData({
				matCardTitle: `Преглед на артикулите на ресторант "${restaurantData?.name ?? ""}"`,
			});
		} else {
			this.stateService.setData({
				matCardTitle: "Преглед на артикулите на ResOrder App",
			});
		}

		return true;
	}

	newItem() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editItem = (document: QueryDocumentSnapshot<DocumentData>) => {
		this.router.navigate([
			this.router.url.split("?")[0],
			document.id,
			"edit",
		]);
	};

	deleteItem(document: QueryDocumentSnapshot<DocumentData>) {
		const itemName = (document.data() as Item)?.name ?? "";

		const firstMsg = `Изтрий артикъл "${itemName}" и всички свързани с него данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете артикул "${itemName}"?`;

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
				switchMap(() => {
					const collectionPath = this.isRestaurantItem
						? `restaurants/${this.restaurantId}/restaurantItems`
						: "generalItems";
					return from(
						this.itemsService.deleteItem(
							document.id,
							collectionPath,
						),
					);
				}),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Артикул ${itemName} беше изтрит успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Артикул ${itemName} не беше изтрит.`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	adjustPrice(document: QueryDocumentSnapshot<DocumentData>) {
		const data = document.data() as Item;
		const currentName: string = data?.name ?? "";
		const currentPrice = data?.price ?? 0;

		this.dialogService
			.openPriceInputDialog(currentName, currentPrice)
			.afterClosed()
			.pipe(
				take(1),
				filter(
					(newPrice): newPrice is number =>
						typeof newPrice === "number" && !Number.isNaN(newPrice),
				),
				concatMap((newPrice) =>
					this.dialogService
						.openConfirmDialog(
							`Сигурни ли сте, че искате да смените цената на артикул "${currentName}" на ${newPrice} лв.?`,
						)
						.afterClosed()
						.pipe(
							take(1),
							filter((res): res is true => res === true),
							switchMap(() => {
								const collectionPath = this.isRestaurantItem
									? `restaurants/${this.restaurantId}/restaurantItems`
									: "generalItems";
								const uId = this.authService.userId();
								return from(
									this.itemsService.adjustItemPrice(
										uId,
										document.id,
										newPrice,
										collectionPath,
									),
								);
							}),
							tap((ok) => {
								if (ok) {
									this.notificationService.success(
										`Цената на артикул ${currentName} беше сменена на ${newPrice} лв.`,
									);
								} else {
									this.notificationService.warn(
										`Цената на артикул ${currentName} не беше сменена на ${newPrice} лв.`,
									);
								}
							}),
						),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	adjustQuantity(document: QueryDocumentSnapshot<DocumentData>) {
		const data = document.data() as Item;
		const currentName = data?.name ?? "";
		const currentQty = data?.quantity ?? 0;

		this.dialogService
			.openQuantityInputDialog(currentName, currentQty)
			.afterClosed()
			.pipe(
				take(1),
				filter(
					(newQuantity): newQuantity is number =>
						typeof newQuantity === "number" &&
						!Number.isNaN(newQuantity),
				),
				concatMap((newQuantity) =>
					this.dialogService
						.openConfirmDialog(
							`Сигурни ли сте, че искате да променените наличните бройки за артикул "${currentName}" с ${newQuantity} бр.?`,
						)
						.afterClosed()
						.pipe(
							take(1),
							filter((res): res is true => res === true),
							switchMap(() => {
								const collectionPath = this.isRestaurantItem
									? `restaurants/${this.restaurantId}/restaurantItems`
									: "generalItems";
								const uId = this.authService.userId();
								return from(
									this.itemsService.adjustItemQuantity(
										uId,
										document.id,
										newQuantity,
										collectionPath,
									),
								);
							}),
							tap((ok) => {
								if (ok) {
									this.notificationService.success(
										`Наличните бройки за артикул "${currentName}" бяха променени с ${newQuantity} бр.`,
									);
								} else {
									this.notificationService.warn(
										`Наличните бройки за артикул "${currentName}" не бяха променени с ${newQuantity} бр.`,
									);
								}
							}),
						),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
