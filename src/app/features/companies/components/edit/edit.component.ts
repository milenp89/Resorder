import {
	Component,
	OnInit,
	OnDestroy,
	inject,
	signal,
	computed,
	ChangeDetectionStrategy,
} from "@angular/core";
import {
	User,
	Company,
	CompanyForm,
	SharedData,
} from "@shared/models/index.models";

import {
	FormBuilder,
	FormGroup,
	ReactiveFormsModule,
	Validators,
} from "@angular/forms";
import {
	entityNameValidator,
	numericValidator,
} from "@shared/validators/custom.validators";

import { Router } from "@angular/router";
import { NgxSpinnerService, NgxSpinnerComponent } from "ngx-spinner";
import { NotificationService } from "@core/services/notification.service";
import { CompaniesService } from "../../services/companies.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { StateService } from "@core/services/state.service";
import { AuthService } from "@core/services/auth.service";
import { CommonModule } from "@angular/common";
import { AddressFormComponent } from "@shared/ui/address-form/address-form.component";
import { MatButtonModule } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";

@Component({
	selector: "app-companies-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrls: ["./edit.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CommonModule,
		NgxSpinnerComponent,
		ReactiveFormsModule,
		AddressFormComponent,
		MatCardModule,
		MatFormFieldModule,
		MatInputModule,
		MatButtonModule,
	],
})
export class CompaniesEditOrNewComponent implements OnInit, OnDestroy {
	// Functional DI (Angular 20 best practice)
	private readonly companiesService = inject(CompaniesService);
	private readonly firestoreShared = inject(FirestoreSharedService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly sharedService = inject(StateService);
	private readonly authService = inject(AuthService);
	private readonly fb = inject(FormBuilder);

	// Derived flags/ids (can remain simple properties if static)
	readonly isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");
	private readonly isNewCompany: boolean = this.router.url
		.split("?")[0]
		.endsWith("/new");

	// Signals for component state
	public companyData = signal<CompanyForm | null>(null);
	public companyDataGathered = signal(false); // Use a signal for this flag

	companyForm!: FormGroup;
	// Properties that depend on isNewCompany
	public componentType: string = "Company";
	public fallbackImage: string = "/assets/dummy-company-logo.png";
	public companySaveLoadingText: string = this.isNewCompany
		? "Фирмата се създава..."
		: "Фирмата се обновява...";
	public companyLoadingDataText: string =
		"Детайлите за фирмата се зареждат...";

	// userId and companyId derivation.
	private readonly userId = computed(
		() => this.authService.currentUser()?.uid,
	);

	companyId: string | null = this.isNewCompany
		? null
		: this.router.url.split("/companies/").pop()!.split("/edit")[0];

	ngOnInit(): void {
		this.companyForm = this.fb.group({
			name: [
				null,
				[
					Validators.required,
					Validators.minLength(5),
					Validators.maxLength(50),
					entityNameValidator,
				],
			],
			EIK: [
				null,
				[
					Validators.minLength(9),
					Validators.maxLength(9),
					numericValidator,
				],
			],
			details: [null, [Validators.required, Validators.minLength(10)]],
			ownerEmail: [null, [Validators.required, Validators.email]],
			supportEmail: [null, [Validators.required, Validators.email]],
			address: [null, Validators.required],
		});
		this.getCompanyAndPrepareData();
	}

	async getCompanyAndPrepareData(): Promise<void> {
		// Added Promise<void> for clarity
		this.spinnerService.show("companyLoadingData");
		try {
			// Fetch user data reactively instead of from localStorage
			const currentUser = this.authService.currentUser();
			const userData: User | null = (currentUser as User) ?? null;
			// Note: helperFunctions.constructPlace(userData) might return an empty string
			// if userData is null or doesn't have required properties. This is fine.
			// We are preparing it early for potential use in the new company default.
			const userPlaceDistrictMunicipality = userData
				? this.helperFunctions.constructPlace(userData)
				: ""; // Provide a default if userData is null

			if (!this.isNewCompany) {
				// Ensure userId is not null when making the call
				const uId = this.userId();
				if (!uId || !this.companyId) {
					this.notificationService.error(
						"Невалиден потребител или идентификатор на фирма.",
					);
					this.spinnerService.hide("companyLoadingData");
					this.saveCompany_cancel_returnToList();
					return;
				}

				const data = await this.companiesService.getCompany(
					uId,
					this.companyId,
				);
				if (!data) {
					this.notificationService.warn(
						"Фирмата не може да бъде заредена.",
					);
					this.saveCompany_cancel_returnToList();
					return; // important: stop here
				}
				this.companyData.set(data); // Set the signal value
				this.patchForm(this.companyData()!);
				this.sharedService.setData({
					matCardTitle: `Редактирай данните за фирма "${this.companyData()!.name}"`,
				});
			} else {
				// New Company
				this.sharedService.setData({ matCardTitle: "Нова Фирма" });
				this.companyData.set({
					// Set the signal value
					name: "NewTestCompany",
					EIK: "207265943",
					supportEmail: userData?.email ?? null,
					ownerEmail: userData?.email ?? null,
					country: "България",
					district: userData?.district ?? null,
					municipality: userData?.municipality ?? null,
					place: userData?.place ?? null,
					supportPhoneNumber: userData?.phoneNumber ?? null,
					placeDistrictMunicipality: userPlaceDistrictMunicipality, // Use the pre-constructed string
					street: userData?.street ?? null,
					streetNumber: userData?.streetNumber ?? null,
					floor: userData?.floor ?? null,
					details: userData?.neighborhood ?? null,
					postCode: userData?.postCode ?? null,
					logoUrl: undefined, // Will be normalized in setCompanyLogo
				} as CompanyForm);
				this.patchForm(this.companyData()!);
			}

			this.setCompanyLogo(); // Call after companyData is set
			this.companyDataGathered.set(true); // Indicate data is ready
		} catch (e) {
			console.error("getCompanyAndPrepareData failed:", e);
			this.notificationService.error(
				"Възникна грешка при зареждане на данните за фирмата.",
			);
			this.saveCompany_cancel_returnToList(); // Redirect on error
		} finally {
			this.spinnerService.hide("companyLoadingData"); // always hide
		}
	}

	private patchForm(data: CompanyForm) {
		this.companyForm.patchValue(
			{
				name: data.name,
				EIK: data.EIK,
				details: data.details,
				ownerEmail: data.ownerEmail,
				supportEmail: data.supportEmail,
				logoUrl: data.logoUrl,
				address: {
					country: data.country,
					district: data.district,
					municipality: data.municipality,
					placeDistrictMunicipality: data.placeDistrictMunicipality,
					place: data.place,
					postCode: data.postCode,
					neighborhood: data.neighborhood,
					street: data.street,
					streetNumber: data.streetNumber,
					floor: data.floor,
				},
			},
			{ emitEvent: false },
		);
	}

	async saveCompany(): Promise<void> {
		const uId = this.userId();
		if (!uId) return;

		if (this.companyForm.invalid) {
			this.companyForm.markAllAsTouched();
			this.helperFunctions.focusOnInvalidFormControl(this.companyForm);
			return;
		}

		const formValue = this.companyForm.getRawValue();
		const newCompanyData: Company = {
			...formValue.address,
			name: formValue.name,
			EIK: formValue.EIK,
			details: formValue.details,
			ownerEmail: formValue.ownerEmail,
			supportEmail: formValue.supportEmail,
			logoUrl: formValue.logoUrl,
		};

		const valid = await this.makeAdditionalChecksForCompany(
			this.companyForm,
			newCompanyData,
		);
		if (!valid) return;

		this.spinnerService.show("companySaveLoading");

		if (this.isNewCompany) {
			const companyCreated = await this.companiesService.createCompany(
				uId,
				newCompanyData,
			);

			if (companyCreated) {
				this.notificationService.success("Фирмата е добавена");
			} else {
				this.notificationService.warn("Фирмата не е добавена");
			}
		} else {
			const id = this.companyId;
			if (!id) return;

			const updatedValues = this.helperFunctions.getChangedFields(
				this.companyData()!,
				newCompanyData,
			);

			if (Object.keys(updatedValues).length > 0) {
				const ok = await this.companiesService.updateCompany(
					uId,
					id,
					updatedValues,
				);
				if (ok) this.notificationService.success("Фирмата е обновена");
				else this.notificationService.warn("Фирмата не е обновена");
			} else {
				this.notificationService.info("Няма направени промени.");
			}
		}

		this.spinnerService.hide("companySaveLoading");
		this.saveCompany_cancel_returnToList();
	}

	saveCompany_cancel_returnToList(cancelled: boolean = false): void {
		// Added void return type
		if (cancelled) {
			if (this.isNewCompany) {
				this.notificationService.info(
					"Създаването на фирмата е отказано",
				);
			} else {
				this.notificationService.info(
					"Обновяването на фирмата е отказано",
				);
			}
		}

		if (this.isNewCompany) {
			this.helperFunctions.navigateBackSegments(1);
		} else {
			this.helperFunctions.navigateBackSegments(2);
		}
	}

	private async makeAdditionalChecksForCompany(
		companyForm: FormGroup,
		companyFormValues: Company = companyForm.getRawValue(),
	): Promise<boolean> {
		// Added Promise<boolean> return type
		// Check if Company with the same name already exists
		if (companyFormValues.name) {
			const companyNameIsAvailable =
				await this.firestoreShared.checkIfDocumentByNameIsAvailable(
					"companiesNames",
					companyFormValues.name,
				);
			if (!companyNameIsAvailable) {
				companyForm.get("name")?.setErrors({
					companyNameAlreadyTaken: true,
				});
				companyForm.get("name")?.markAsTouched(); // Add parentheses for method call
				this.helperFunctions.focusOnSpecificFormControl("name");
				return false;
			}
		}
		// Check if Company with the same EIK already exists
		if (companyFormValues.EIK) {
			const companyEIKIsAvailable =
				await this.firestoreShared.checkIfDocumentByNameIsAvailable(
					"companiesEIK",
					companyFormValues.EIK,
				);
			if (!companyEIKIsAvailable) {
				companyForm.get("EIK")?.setErrors({ EIKAlreadyTaken: true });
				this.helperFunctions.focusOnSpecificFormControl("EIK");
				companyForm.get("EIK")?.markAsTouched(); // Add parentheses for method call
				return false;
			}
		}
		// Check if the ownerEmail of the Company is of registered user
		if (this.isAdminEndpoint) {
			if (companyFormValues.ownerEmail) {
				const companyOwnerEmailIsAvailable =
					await this.firestoreShared.getUserByEmail(
						companyFormValues.ownerEmail,
					);
				if (!companyOwnerEmailIsAvailable) {
					companyForm.get("ownerEmail")?.setErrors({
						noUserFoundRegisteredWithThisEmail: true,
					});
					this.helperFunctions.focusOnSpecificFormControl(
						"ownerEmail",
					);
					companyForm.get("ownerEmail")?.markAsTouched(); // Add parentheses for method call
					return false;
				}
			}
		}
		return true; // Form is valid
	}

	setCompanyLogo(): void {
		// Added void return type
		const currentCompanyData = this.companyData(); // Access signal value
		if (currentCompanyData) {
			this.companyData.set({
				...currentCompanyData,
				logoUrl: currentCompanyData.logoUrl
					? currentCompanyData.logoUrl
					: "/assets/dummy-company-logo.png",
			});
		}
	}

	ngOnDestroy(): void {
		// Added void return type
		this.sharedService.setData(new SharedData());
	}
}
