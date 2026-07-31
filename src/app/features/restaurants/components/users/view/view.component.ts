import {
	Component,
	ViewChild,
	OnInit,
	AfterViewInit,
	OnDestroy,
	inject,
	DestroyRef,
	computed,
	effect,
	signal,
	Signal,
	ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { concatMap, filter, from, switchMap, take, tap } from "rxjs";
import { DialogService } from "@core/services/dialog.service";
import { NotificationService } from "@core/services/notification.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import { RestaurantsService } from "../../../services/restaurants.service";
import {
	Columns,
	Restaurant,
	SharedData,
	User,
} from "@shared/models/index.models";
import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";
import columnsJson from "./users_columns.json";

import { StateService } from "@core/services/state.service";
import { NgxSpinnerModule } from "ngx-spinner";
import { Auth } from "@angular/fire/auth";

// Firebase v9 modular snapshot types
import type {
	DocumentSnapshot,
	DocumentData,
	QueryDocumentSnapshot,
} from "firebase/firestore";

@Component({
	selector: "app-restaurant-users-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CommonModule,
		NgxSpinnerModule,
		FilterComponent,
		TableListComponent,
	],
})
export class RestaurantsRestaurantUsersViewComponent
	implements OnInit, AfterViewInit, OnDestroy
{
	// Functional DI per Angular 20 best practices
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	private readonly restaurantsService = inject(RestaurantsService);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly stateService = inject(StateService);
	private readonly destroyRef = inject(DestroyRef);

	// Modernized authentication source (AngularFire Auth instead of localStorage)
	private readonly auth = inject(Auth);

	// Signals for component state
	readonly componentType = "Restaurant Users";
	readonly newUserText = "Нов админ/оператор";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	readonly restaurantName = signal<string>("");
	readonly goBackTo = signal<string>("");

	// Derived title that updates the stateService whenever restaurantName changes
	private readonly pageTitle = computed(
		() =>
			`Управляване на потребителския достъп до ресторант "${this.restaurantName()}`,
	);

	private readonly syncTitleEffect = effect(() => {
		this.stateService.setData({ matCardTitle: this.pageTitle() });
	});

	// Preserve original behavior for restaurantId parsing
	restaurantId: string = this.router.url
		.split("/restaurants/")
		.pop()!
		.split("/restaurant-users")[0];

	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;

	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	ngOnInit(): void {
		this.setTitleAndOthers();
	}

	ngAfterViewInit(): void {
		this.tableListComponent.refreshOnDemand();
	}

	async setTitleAndOthers() {
		// Modernized: use AngularFire Auth instead of localStorage
		const uId: string | null = this.auth.currentUser?.uid ?? null;

		// getRestaurant returns DocumentData | null; cast for title usage
		const restaurantData = (await this.restaurantsService.getRestaurant(
			uId ?? "",
			this.restaurantId,
		)) as Restaurant | null;

		this.restaurantName.set(restaurantData?.name ?? "");
		this.goBackTo.set("");

		return true;
	}

	newUser() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editUserRole = (doc: DocumentSnapshot<DocumentData>) => {
		this.router.navigate([
			this.router.url.split("?")[0],
			doc.ref.id,
			"edit",
		]);
	};

	removeUserRole(docSnap: QueryDocumentSnapshot<User>) {
		const docId = docSnap.id;
		const { email: userEmail } = docSnap.data();

		const firstMsg = `Изтрий потребител ${userEmail} и всички свързани с него данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете всичко за потребител ${userEmail}?`;

		this.dialogService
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
					from(
						this.restaurantsService.deleteRestaurantUser(
							this.restaurantId,
							docId,
						),
					),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Потребител ${userEmail} беше изтрит успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Потребител ${userEmail} не беше изтрит.`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	ngOnDestroy() {
		// Clear shared layout/title data
		this.stateService.setData(new SharedData());
	}
}
