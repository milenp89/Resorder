import {
	Component,
	ViewChild,
	OnInit,
	OnDestroy,
	inject,
	signal,
	computed,
	ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { EditOrNewFormComponent } from "@shared/ui/edit-or-new-form/edit-or-new-form.component";
import {
	User,
	Restaurant,
	RestaurantForm,
	EditOrNewEmitEvent,
	SharedData,
	Company,
} from "@shared/models/index.models";
import { FormGroup } from "@angular/forms";
import { Router } from "@angular/router";
import { NgxSpinnerComponent, NgxSpinnerService } from "ngx-spinner";
import { NotificationService } from "@core/services/notification.service";
import { RestaurantsService } from "../../services/restaurants.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { CompaniesService } from "@features/companies/services/companies.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { BehaviorSubject, Observable } from "rxjs";
import { StateService } from "@core/services/state.service";
import { AuthService } from "@core/services/auth.service";

import { DocumentData } from "firebase/firestore";

@Component({
	selector: "app-restaurants-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrls: ["./edit.component.scss"],
	imports: [CommonModule, EditOrNewFormComponent, NgxSpinnerComponent],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RestaurantsEditOrNewComponent implements OnInit, OnDestroy {
	private readonly restaurantsService = inject(RestaurantsService);
	private readonly companiesService = inject(CompaniesService);
	private readonly firestoreShared = inject(FirestoreSharedService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly stateService = inject(StateService);
	private readonly authService = inject(AuthService);

	readonly isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");
	private readonly isNewRestaurant: boolean = this.router.url
		.split("?")[0]
		.endsWith("/new");

	public restaurantData = signal<RestaurantForm | null>(null);
	public componentType: string = "Restaurant";
	public restaurantDataGathered = signal(false);

	public fallbackImage: string = "/assets/dummy-company-logo.png";
	public restaurantSaveLoadingText: string = this.isNewRestaurant
		? "Ресторанта се създава..."
		: "Ресторанта се обновява...";
	public restaurantLoadingDataText: string =
		"Детайлите за ресторанта се зареждат...";

	private readonly userId = computed(() => this.authService.currentUser()?.uid);
	restaurantId: string = this.router.url
		.split("/restaurants/")
		.pop()!
		.split("/edit")[0];

	companies$!: Observable<Company[]>;
	startAt: BehaviorSubject<string> = new BehaviorSubject<string>("");

	@ViewChild(EditOrNewFormComponent, { static: false })
	editOrNewFormComponent!: EditOrNewFormComponent;

	ngOnInit(): void {
		this.spinnerService.show("restaurantLoadingData");
		this.companies$ = this.companiesService.getCompaniesObservable(
			this.startAt,
		);
		this.getRestaurantAndPrepareData();
	}

	private async getRestaurantAndPrepareData(): Promise<void> {
		const currentUser = this.authService.currentUser();
		const userData: User | null = (currentUser as User) ?? null;
		
		const userEmail: string | null = userData?.email ?? null;
		//const userCountry: string | null = userData?.country ?? null;
		const userPlace: string | null = userData?.place ?? null;
		const userMunicipality: string | null = userData?.municipality ?? null;
		const userDistrict: string | null = userData?.district ?? null;
		const userNeighborhood: string | null = userData?.neighborhood ?? null;
		const userPostCode: number | null = userData?.postCode ?? null;
		const userStreet: string | null = userData?.street ?? null;
		const userStreetNumber: number | null = userData?.streetNumber ?? null;
		const userFloor: number | null = userData?.floor ?? null;
		const phoneNumber: string | null = userData?.phoneNumber ?? null;

		const userPlaceDistrictMunicipality =
			this.helperFunctions.constructPlace(userData as User) ?? null;

		if (!this.isNewRestaurant) {
			const uId = this.userId();
			const res = (await this.restaurantsService.getRestaurant(
				uId ?? "",
				this.restaurantId,
			)) as RestaurantForm | null;

			if (!res) {
				this.notificationService.warn(
					"Ресторанта не може да бъде заредена.",
				);
				this.spinnerService.hide("restaurantLoadingData");
				this.saveRestaurant_cancel_returnToList();
				return;
			} else {
				this.restaurantData.set(res);
				this.stateService.setData({
					matCardTitle: `Редактирай данните за ресторант "${res.name}"`,
				});
			}
		} else {
			this.stateService.setData({ matCardTitle: `Нов ресторант` });
			this.restaurantData.set({
				name: "NewTestRestaurant",
				supportEmail: userEmail ?? "",
				ownerEmail: userEmail ?? "",
				parentCompanyName: "",
				country: "България",
				district: userDistrict ?? null,
				municipality: userMunicipality ?? null,
				place: userPlace ?? null,
				supportPhoneNumber: phoneNumber ?? null,
				placeDistrictMunicipality:
					userPlaceDistrictMunicipality ?? null,
				street: userStreet ?? null,
				streetNumber: userStreetNumber ?? null,
				floor: userFloor ?? null,
				details: userNeighborhood ?? null,
				postCode: userPostCode ?? null,
				logoUrl: "",
			} as RestaurantForm);
		}

		await this.setRestaurantLogo();

		this.restaurantDataGathered.set(true);

		this.spinnerService.hide("restaurantLoadingData");
	}

	async saveRestaurant(data: EditOrNewEmitEvent): Promise<boolean> {
		const restaurantForm: FormGroup = data.form;

		if (this.isNewRestaurant) {
			const valid =
				await this.makeAdditionalChecksForRestaurant(restaurantForm);
			if (!valid) return false;

			this.spinnerService.show("restaurantSaveLoading");
			const uId = this.userId();
			const restaurantCreated =
				await this.restaurantsService.createRestaurant(
					uId ?? "",
					restaurantForm.getRawValue(),
				);

			if (restaurantCreated) {
				this.notificationService.success("Ресторанта е добавена");
			} else {
				this.notificationService.warn("Ресторанта не е добавена");
			}
		} else {
			const restaurantForm_onlyUpdatedValues =
				data.updatedValues as Restaurant;
			const valid = await this.makeAdditionalChecksForRestaurant(
				restaurantForm,
				restaurantForm_onlyUpdatedValues,
			);
			if (!valid) return false;

			this.spinnerService.show("restaurantSaveLoading");
			
			const uId = this.userId();
			const restaurantUpdated =
				await this.restaurantsService.updateRestaurant(
					uId ?? "",
					this.restaurantId,
					restaurantForm_onlyUpdatedValues,
				);

			if (restaurantUpdated) {
				this.notificationService.success("Ресторанта е обновен");
			} else {
				this.notificationService.warn("Ресторанта не е обновен");
				this.spinnerService.hide("restaurantSaveLoading");
				return false;
			}
		}

		this.spinnerService.hide("restaurantSaveLoading");
		this.saveRestaurant_cancel_returnToList();
		return true;
	}

	saveRestaurant_cancel_returnToList(cancelled: boolean = false) {
		if (cancelled) {
			if (this.isNewRestaurant) {
				this.notificationService.info(
					"Създаването на Ресторанта е отказано",
				);
			} else {
				this.notificationService.info(
					"Обновяването на Ресторанта е отказано",
				);
			}
		}

		if (this.isNewRestaurant) {
			this.helperFunctions.navigateBackSegments(1);
		} else {
			this.helperFunctions.navigateBackSegments(2);
		}
	}

	private async makeAdditionalChecksForRestaurant(
		restaurantForm: FormGroup,
		restaurantFormValues: Restaurant = restaurantForm.getRawValue(),
	): Promise<boolean> {
		if (restaurantFormValues.name) {
			const restaurantNameIsAvailable =
				await this.firestoreShared.checkIfDocumentByNameIsAvailable(
					"restaurantsNames",
					restaurantFormValues.name,
				);
			if (!restaurantNameIsAvailable) {
				this.notificationService.warn(
					"Ресторант с такова име вече съществува",
				);

				restaurantForm.get("name")?.setErrors({
					restaurantNameAlreadyTaken: true,
				});
				restaurantForm.get("name")?.markAsTouched();
				this.helperFunctions.focusOnSpecificFormControl("name");
				return false;
			}
		}

		if (restaurantFormValues.parentCompanyName) {
			const parentCompany: boolean | DocumentData =
				(await this.firestoreShared.checkIfDocumentByNameIsAvailable(
					"companiesNames",
					restaurantFormValues.parentCompanyName,
					true,
				)) as Company[];

			if (!parentCompany || Object.keys(parentCompany).length === 0) {
				restaurantForm.get("parentCompanyName")?.setErrors({
					invalidParentCompany: true,
				});

				restaurantForm.get("parentCompanyName")?.markAsTouched();
				this.helperFunctions.focusOnSpecificFormControl(
					"parentCompanyName",
				);
				return false;
			} else {
				const uId = this.userId();
				const parentCompany_ownerByUser =
					await this.companiesService.getCompany(
						uId ?? "",
						parentCompany["companyUID"],
					);

				if (
					!parentCompany_ownerByUser ||
					(parentCompany_ownerByUser &&
						typeof parentCompany_ownerByUser.status === "string" &&
						!parentCompany_ownerByUser.status.startsWith("enabled"))
				) {
					restaurantForm.get("parentCompanyName")?.setErrors({
						invalidParentCompany: true,
					});

					restaurantForm.get("parentCompanyName")?.markAsTouched();
					this.helperFunctions.focusOnSpecificFormControl(
						"parentCompanyName",
					);
					return false;
				}
			}
		}

		if (this.isAdminEndpoint) {
			if (restaurantFormValues.ownerEmail) {
				const restaurantOwnerEmailIsAvailable =
					await this.firestoreShared.getUserByEmail(
						restaurantFormValues.ownerEmail,
					);
				if (!restaurantOwnerEmailIsAvailable) {
					restaurantForm.get("ownerEmail")?.setErrors({
						noUserFoundRegisteredWithThisEmail: true,
					});
					this.helperFunctions.focusOnSpecificFormControl(
						"ownerEmail",
					);
					restaurantForm.get("ownerEmail")?.markAsTouched();
					return false;
				}
			}
		}
		return true;
	}

	private async setRestaurantLogo(): Promise<void> {
		const current = this.restaurantData();
		if (current) {
			this.restaurantData.set({
				...current,
				logoUrl: current.logoUrl
					? current.logoUrl
					: "/assets/dummy-restaurant-logo.png",
			});
		}
	}

	searchParentCompanies(searchText: string) {
		this.startAt.next(searchText);
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
