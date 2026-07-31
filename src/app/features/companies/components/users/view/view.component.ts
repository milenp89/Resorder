import {
	Component,
	ViewChild,
	inject,
	ChangeDetectionStrategy,
	DestroyRef,
	Signal,
	signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { from } from "rxjs";
import { filter, take, concatMap, switchMap, tap } from "rxjs/operators";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { QueryDocumentSnapshot } from "firebase/firestore";

import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import { CompaniesService } from "../../../services/companies.service";
import {
	Columns,
	Company,
	SharedData,
} from "@shared/models/index.models";
import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";

import columnsJson from "./users_columns.json";

import { StateService } from "@core/services/state.service";
import { AuthService } from "@core/services/auth.service";
import { NgxSpinnerModule } from "ngx-spinner";

@Component({
	selector: "app-company-users-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		NgxSpinnerModule,
		TableListComponent,
		FilterComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompaniesCompanyUsersViewComponent {
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	private readonly route = inject(ActivatedRoute);
	private readonly companiesService = inject(CompaniesService);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly stateService = inject(StateService);
	private readonly authService = inject(AuthService);
	private readonly destroyRef = inject(DestroyRef);

	readonly componentType: string = "Company Users";
	readonly newUserText: string = "Нов админ/оператор";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	// Resolve once from current URL. If you later switch to route params, replace this accordingly.
	readonly companyId: string = this.router.url
		.split("/companies/")
		.pop()!
		.split("/company-users")[0];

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
		const uId: string = this.authService.userId();
		const companyData: Company | null =
			await this.companiesService.getCompany(uId, this.companyId);

		if (!companyData) {
			this.notificationService.warn("Фирмата не може да бъде заредена.");
			this.router.navigate(["/companies"]);
			return false;
		}

		this.stateService.setData({
			matCardTitle: `Управляване на потребителския достъп до фирма "${companyData.name}"`,
		});
		return true;
	}

	newUser() {
		this.router.navigate([this.router.url.split("?")[0], "new"]);
	}

	editUserRole(doc: QueryDocumentSnapshot<{ email?: string }>) {
		this.router.navigate([this.router.url.split("?")[0], doc.id, "edit"]);
	}

	removeUserRole(doc: QueryDocumentSnapshot<{ email?: string }>) {
		const userId = doc.id;
		const { email: userEmail = "" } = doc.data();

		const firstMsg = `Изтрий потребител ${userEmail} и всички свързани с него данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете всичко за потребител ${userEmail}?`;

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
						this.companiesService.deleteCompanyUser(
							this.companyId,
							userId,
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
		this.stateService.setData(new SharedData());
	}
}
