import {
	Component,
	inject,
	computed,
	ChangeDetectionStrategy,
	signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { FormGroup } from "@angular/forms";
import { NgxSpinnerModule, NgxSpinnerService } from "ngx-spinner";
import { CompaniesService } from "../../../services/companies.service";
import { NotificationService } from "@core/services/notification.service";
import {
	Company,
	CompanyUsers,
	CompanyUsersForm,
	EditOrNewEmitEvent,
	SharedData,
} from "@shared/models/index.models";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { AuthService } from "@core/services/auth.service";
import { EditOrNewFormUsersComponent } from "@shared/ui/edit-or-new-form-users/edit-or-new-form-users.component";
import { StateService } from "@core/services/state.service";

@Component({
	selector: "app-company-users-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrls: ["./edit.component.scss"],
	imports: [CommonModule, NgxSpinnerModule, EditOrNewFormUsersComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompaniesCompanyUsersEditOrNewComponent {
	private readonly companiesService = inject(CompaniesService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);
	private readonly authService = inject(AuthService);
	private readonly helperFunctions = inject(HelperFunctionsService);

	// Derived flags and ids (unchanged)
	private readonly isNewUserSig = computed(() =>
		this.router.url.split("?")[0].endsWith("/new"),
	);
	get isNewUser(): boolean {
		return this.isNewUserSig();
	}

	private readonly userIdSig = computed(() => {
		const base = this.router.url.split("?")[0];
		if (base.endsWith("edit")) {
			const seg = base.split("/company-users/").pop();
			return seg ? seg.split("/edit")[0] : "";
		}
		return "";
	});
	get userId(): string {
		return this.userIdSig();
	}

	private readonly companyIdSig = computed(() => {
		const seg = this.router.url.split("/companies/").pop();
		return seg ? seg.split("/company-users")[0] : "";
	});
	get companyId(): string {
		return this.companyIdSig();
	}

	// Convert mutable state to signals
	public companyUserData = signal<CompanyUsersForm | null>(null);

	// Keep constants as plain values
	public componentType: string = "Company User";
	public fallbackImage: string = "/assets/dummy-user-profile-picture.png";

	// Derive UI text via computed signal
	private readonly saveLoadingTextSig = computed(() =>
		this.isNewUserSig()
			? "Потребителя се създава..."
			: "Потребителя се обновява...",
	);
	get saveLoadingText(): string {
		return this.saveLoadingTextSig();
	}
	public loadingDataText: string = "Детайлите за потребителя се зареждат...";

	ngOnInit(): void {
		this.spinnerService.show("loadingData");
		this.getCompanyUserAndPrepareData();
	}

	private async getCompanyName(): Promise<string> {
		const uid: string = this.authService.userId();
		const companyData: Company | null =
			await this.companiesService.getCompany(uid, this.companyId);
		return companyData?.name ?? "";
	}

	async getCompanyUserAndPrepareData(): Promise<void> {
		const companyName = await this.getCompanyName();

		if (!this.isNewUser) {
			const data = await this.companiesService.getCompanyUser(
				this.companyId,
				this.userId,
			);

			if (!data) {
				this.notificationService.warn(
					"Потребителя не може да бъде зареден",
				);
				this.spinnerService.hide("loadingData");
				this.saveUser_cancel_returnToList();
				return;
			}

			this.companyUserData.set(data as CompanyUsersForm);

			this.stateService.setData({
				matCardTitle: `Редактирай достъпа до фирма "${companyName}" за потребител "${this.companyUserData()?.email ?? ""}"`,
			});
		} else {
			this.stateService.setData({
				matCardTitle: `Нов потребител с достъп до фирма "${companyName}"`,
			});
			this.companyUserData.set(new CompanyUsersForm());
		}

		this.spinnerService.hide("loadingData");
	}

	async saveUser(data: EditOrNewEmitEvent): Promise<boolean> {
		const companyUserForm: FormGroup = data.form;

		if (this.isNewUser) {
			this.spinnerService.show("saveLoading");

			const created = await this.companiesService.createCompanyUser(
				this.companyId,
				companyUserForm.getRawValue(),
			);

			if (created) {
				this.notificationService.success("Потребителя е добавен");
			} else {
				this.notificationService.warn("Потребителя не е добавен");
			}
		} else {
			const companyUserForm_onlyUpdatedValues =
				data.updatedValues as CompanyUsers;

			this.spinnerService.show("saveLoading");

			const updated = await this.companiesService.updateCompanyUser(
				this.companyId,
				this.userId,
				companyUserForm_onlyUpdatedValues,
			);

			if (updated) {
				this.notificationService.success("Потребителя е обновен");
			} else {
				this.notificationService.warn("Потребителя не е обновен");
				this.spinnerService.hide("saveLoading");
				return false;
			}
		}

		this.spinnerService.hide("saveLoading");
		this.saveUser_cancel_returnToList();
		return true;
	}

	saveUser_cancel_returnToList(cancelled: boolean = false): void {
		if (cancelled) {
			if (this.isNewUser) {
				this.notificationService.info(
					"Създаването на потребителя е отказано",
				);
			} else {
				this.notificationService.info(
					"Обновяването на потребителя е отказано",
				);
			}
		}

		if (this.isNewUser) {
			this.helperFunctions.navigateBackSegments(1);
		} else {
			this.helperFunctions.navigateBackSegments(2);
		}
	}

	ngOnDestroy(): void {
		this.stateService.setData(new SharedData());
	}
}
