import {
	Component,
	ViewChild,
	inject,
	signal,
	afterRenderEffect,
	ChangeDetectionStrategy,
	DestroyRef,
	Signal,
	WritableSignal,
} from "@angular/core";
import { CommonModule, Location } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { from } from "rxjs";
import { filter, take, concatMap, switchMap, tap } from "rxjs/operators";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

import { CompaniesService } from "../../services/companies.service";
import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { StateService } from "@core/services/state.service";
import {
	Columns,
	Company,
	KeyAndValue,
	SharedData,
} from "@shared/models/index.models";
import columnsJson from "./companies_columns.json";

import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";
import {
	DocumentReference,
	QueryDocumentSnapshot,
} from "@angular/fire/firestore";
import { NgxSpinnerModule } from "ngx-spinner";

@Component({
	selector: "app-companies-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		NgxSpinnerModule,
		FilterComponent, // Imported as a standalone dependency
		TableListComponent, // Imported as a standalone dependency
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompaniesViewComponent {
	private readonly companiesService = inject(CompaniesService);
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly activatedRoute = inject(ActivatedRoute);
	private readonly location = inject(Location);
	private readonly stateService = inject(StateService);
	private readonly destroyRef = inject(DestroyRef);

	readonly componentType: string = "Company";
	readonly newCompanyText: string = "Нова фирма";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	// Converted to a signal for better reactivity
	parentCompanyName_keyValuePair: WritableSignal<KeyAndValue> = signal({});

	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;

	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	private didInitialRefresh = signal(false);

	constructor() {
		// Moved afterRenderEffect to the constructor to fix injection context error
		afterRenderEffect(() => {
			if (!this.didInitialRefresh() && this.tableListComponent) {
				this.tableListComponent.refreshOnDemand();
				this.didInitialRefresh.set(true);
			}
		});
	}

	ngOnInit(): void {
		this.activatedRoute.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((qp) => {
				const parentCompanyName = qp.get("parentCompanyName");
				if (parentCompanyName) {
					this.parentCompanyName_keyValuePair.set({
						key: "name",
						value: parentCompanyName,
					});
					// Remove query params from URL after reading them
					this.location.replaceState(this.router.url.split("?")[0]);
				} else {
					this.parentCompanyName_keyValuePair.set({});
				}
			});

		this.stateService.setData({
			matCardTitle: "Преглед на фирмите",
		});
	}

	newCompany() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editCompany(
		document: QueryDocumentSnapshot<Company> | DocumentReference<Company>,
	) {
		const docId = document.id;
		if (!docId) return false;
		this.router.navigate([this.router.url.split("?")[0], docId, "edit"]);
		return true;
	}

	deleteCompany(document: QueryDocumentSnapshot<Company>) {
		const docId: string = document.id;
		const { name: companyName } = document.data();
		if (!docId) return false;

		const firstMsg = `Изтрий фирма ${companyName} и всички свързани с нея данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете всичко за фирма ${companyName}?`;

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
					from(this.companiesService.deleteCompany(docId)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Фирма ${companyName} беше изтрит успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Фирма ${companyName} не беше изтрит.`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	async approvePendingReview(document: QueryDocumentSnapshot<Company>) {
		const docId: string = document.id;
		const { name: companyName, status: companyStatus = "" } =
			document.data(); // Explicitly set default to ""
		if (!docId) return false;

		const msg = `Потвърди промяната на статуса на фирма ${companyName} от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна`;

		this.dialogService
			.openConfirmDialog(msg)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				switchMap(() =>
					from(this.companiesService.approvePendingReview(docId)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Статуса на фирма ${companyName} беше променен успешно от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна`,
						);
						this.tableListComponent.entityToCompareById = "";
						this.tableListComponent.entityToCompareById_data =
							{} as Company;
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Статуса на фирма ${companyName} не беше променен от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	async declinePendingReview(document: QueryDocumentSnapshot<Company>) {
		const docId: string = document.id;
		const { name: companyName, status: companyStatus = "" } =
			document.data(); // Explicitly set default to ""
		if (!docId) return false;

		const msg = `Откажи промяната на статуса на фирма ${companyName} от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна`;

		this.dialogService
			.openConfirmDialog(msg)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				switchMap(() =>
					from(this.companiesService.declinePendingReview(docId)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							`Промяната на статуса фирма ${companyName} от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна беше отказан успешно`,
						);
						this.tableListComponent.entityToCompareById = "";
						this.tableListComponent.entityToCompareById_data =
							{} as Company;
						this.tableListComponent.refreshOnDemand();
					} else {
						this.notificationService.warn(
							`Промяната на статуса фирма ${companyName} от ${this.helperFunctions.constructStatusText(companyStatus)} на Активна не беше отказан`,
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	async getCompanyDataDifferencesById(companyId: string = "") {
		this.tableListComponent.entityToCompareById = companyId;
		if (companyId) {
			this.tableListComponent.entityToCompareById_data =
				await this.companiesService.getCompanyDataFromPendingReview(
					companyId,
				);
			delete this.tableListComponent.entityToCompareById_data.createdAt;
		} else {
			this.tableListComponent.entityToCompareById_data = {} as Company;
		}
	}

	viewCompanyUsers(companyDocument: QueryDocumentSnapshot<Company>) {
		const id: string = companyDocument.id;
		if (!id) return;
		this.router.navigate([
			this.router.url.split("?")[0],
			id,
			"company-users",
		]);
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
