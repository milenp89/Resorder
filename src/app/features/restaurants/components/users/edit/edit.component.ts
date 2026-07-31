import {
	Component,
	OnInit,
	OnDestroy,
	inject,
	signal,
	ChangeDetectionStrategy,
} from "@angular/core";
import { RestaurantsService } from "../../../services/restaurants.service";
import { NotificationService } from "@core/services/notification.service";
import { Router } from "@angular/router";
import { NgxSpinnerService, NgxSpinnerComponent } from "ngx-spinner";
import {
	EditOrNewEmitEvent,
	Restaurant,
	RestaurantUsers,
	RestaurantUsersForm,
	SharedData,
} from "@shared/models/index.models";
import { FormGroup } from "@angular/forms";
import { StateService } from "@core/services/state.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { CommonModule } from "@angular/common";
import { EditOrNewFormUsersComponent } from "@shared/ui/edit-or-new-form-users/edit-or-new-form-users.component";

@Component({
	selector: "app-restaurant-users-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrl: "./edit.component.scss",
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [NgxSpinnerComponent, CommonModule, EditOrNewFormUsersComponent],
})
export class RestaurantsRestaurantUsersEditOrNewComponent
	implements OnInit, OnDestroy
{
	// Functional DI (Angular 20 best practices)
	private readonly restaurantsService = inject(RestaurantsService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);
	private readonly helperFunctions = inject(HelperFunctionsService);

	readonly isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");
	private readonly isNewUser: boolean = this.router.url
		.split("?")[0]
		.endsWith("/new");

	// Signal for component state
	public restaurantUserData = signal<RestaurantUsersForm | null>(null);

	public componentType: string = "Restaurant User";
	public fallbackImage: string = "@assets/dummy-user-profile-picture.png";
	public saveLoadingText: string = this.isNewUser
		? "Потребителя се създава..."
		: "Потребителя се обновява...";
	public loadingDataText: string = "Детайлите за потребителя се зареждат...";

	userId: string = this.router.url.split("?")[0].endsWith("edit")
		? this.router.url.split("/restaurant-users/").pop()!.split("/edit")[0]
		: "";

	restaurantId: string = this.router.url
		.split("/restaurants/")
		.pop()!
		.split("/restaurant-users")[0];

	ngOnInit(): void {
		this.spinnerService.show("loadingData");
		this.getRestaurantUserAndPrepareData();
	}

	private async getRestaurantName(): Promise<string> {
		const uId: string | null = localStorage.getItem("user")
			? JSON.parse(localStorage.getItem("user")!).uid
			: null;

		// getRestaurant returns DocumentData | null; cast for name usage
		const restaurantData = (await this.restaurantsService.getRestaurant(
			uId ?? "",
			this.restaurantId,
		)) as Restaurant | null;

		return restaurantData?.name ?? "";
	}

	private async getRestaurantUserAndPrepareData(): Promise<void> {
		const restaurantName = await this.getRestaurantName();

		if (!this.isNewUser) {
			const userData = await this.restaurantsService.getRestaurantUser(
				this.restaurantId,
				this.userId,
			);

			if (!userData && userData != null) {
				this.notificationService.warn(
					"Потребителя не може да бъде зареден",
				);
				this.spinnerService.hide("loadingData");
				this.saveUser_cancel_returnToList();
				return;
			} else {
				this.restaurantUserData.set(userData as RestaurantUsersForm);
				this.stateService.setData({
					matCardTitle: `Редактирай достъпа до ресторант "${restaurantName}" за потребител "${(userData as RestaurantUsersForm).email}"`,
				});
			}
		} else {
			this.stateService.setData({
				matCardTitle: `Нов потребител с достъп до ресторант "${restaurantName}"`,
			});
			this.restaurantUserData.set({
				email: "",
				role: "",
			});
		}
		this.spinnerService.hide("loadingData");
	}

	async saveUser(data: EditOrNewEmitEvent): Promise<boolean> {
		const restaurantUserForm: FormGroup = data.form;

		if (this.isNewUser) {
			this.spinnerService.show("saveLoading");

			const restaurantCreated =
				await this.restaurantsService.createRestaurantUser(
					this.restaurantId,
					restaurantUserForm.getRawValue(),
				);

			if (restaurantCreated) {
				this.notificationService.success("Потребителя е добавен");
			} else {
				this.notificationService.warn("Потребителя не е добавен");
			}
		} else {
			const restaurantUserForm_onlyUpdatedValues =
				data.updatedValues as RestaurantUsers;

			this.spinnerService.show("saveLoading");

			const restaurantUpdated =
				await this.restaurantsService.updateRestaurantUser(
					this.restaurantId,
					this.userId,
					restaurantUserForm_onlyUpdatedValues,
				);
			if (restaurantUpdated) {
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

	saveUser_cancel_returnToList(cancelled: boolean = false) {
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

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
