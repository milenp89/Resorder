import {
	Component,
	ChangeDetectionStrategy,
	inject,
	computed,
	afterRenderEffect,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router, NavigationEnd } from "@angular/router";
import { FormGroup, ReactiveFormsModule } from "@angular/forms";
import { filter, map, startWith } from "rxjs/operators";
import { from } from "rxjs";
import { toSignal } from "@angular/core/rxjs-interop";

import { NgxSpinnerService, NgxSpinnerModule } from "ngx-spinner";

import {
	UserForm,
	ResponseObject,
	EditOrNewEmitEvent,
	SharedData,
} from "@shared/models/index.models";

import { ProfilePersonalDetailsService } from "../../../services/personal-details.service";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { NotificationService } from "@core/services/notification.service";
import { StateService } from "@core/services/state.service";
import { EditOrNewFormComponent } from "@shared/ui/edit-or-new-form/edit-or-new-form.component";

@Component({
	selector: "app-profile-personal-details-edit",
	templateUrl: "./edit.component.html",
	styleUrls: ["./edit.component.scss"],
	imports: [
		CommonModule,
		NgxSpinnerModule,
		CommonModule,
		ReactiveFormsModule, // <--- Required for FormGroup and form controls
		EditOrNewFormComponent, // <--- Required for your custom child component
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePersonalDetailsEditComponent {
	private readonly profileService = inject(ProfilePersonalDetailsService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService); // Inject the SERVICE
	private readonly photosProcessingService = inject(PhotosProcessingService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);

	public componentType = "Profile";
	public fallbackImage = "/assets/dummy-user-profile-picture.png";
	public profileSaveLoadingText = "Профила се обновява...";
	public profileLoadingDataText = "Детайлите за профила се зареждат...";

	private readonly isAdminEndpointSig = toSignal(
		this.router.events.pipe(
			filter((e): e is NavigationEnd => e instanceof NavigationEnd),
			startWith(null),
			map(() => this.router.url.startsWith("/admin/")),
		),
		{ initialValue: this.router.url.startsWith("/admin/") },
	);

	private readonly isAdminEndpointStatic =
		this.router.url.startsWith("/admin/");
	public readonly userId: string = this.isAdminEndpointStatic
		? (this.router.url.split("/users/").pop() || "").split("/edit")[0]
		: (() => {
				const raw = localStorage.getItem("user");
				try {
					return raw ? (JSON.parse(raw).uid ?? "") : "";
				} catch {
					return "";
				}
			})();

	public readonly profileData = toSignal<UserForm | null>(
		from(this.profileService.getProfile(this.userId)),
		{ initialValue: null },
	);

	public readonly profileDataGathered = computed(() => !!this.profileData());

	constructor() {
		// Show the spinner immediately via global service ID
		// Using global service instance (not DI-injected component) to control by ID
		this.spinnerService.show("editProfileLoading");

		afterRenderEffect(() => {
			const data = this.profileData();
			const isAdmin = this.isAdminEndpointSig();

			if (data) {
				const title = isAdmin
					? `Редактиране на потребителският профил на "${data.email}"`
					: "Редактирай профила си";
				this.stateService.setData({ matCardTitle: title });
				this.spinnerService.hide("editProfileLoading");
			} else {
				this.stateService.setData(new SharedData());
			}
		});
	}

	async updateProfile(data: EditOrNewEmitEvent) {
		const profileForm: FormGroup = data.form;
		const profileForm_onlyUpdatedValues = (data.updatedValues ||
			{}) as UserForm;
		const profileForm_values: UserForm = {
			...(profileForm.getRawValue() as UserForm),
		};

		this.spinnerService.show("updateProfileLoading");

		if (
			profileForm_onlyUpdatedValues.userAttachedPhotoURL &&
			(profileForm_values.useUserAttachedPhoto ||
				!profileForm_values.providerPhotoURL)
		) {
			try {
				const filePathAndName = `images/profilePhotos/${this.userId}`;

				const imageBlob = await fetch(
					profileForm_onlyUpdatedValues.userAttachedPhotoURL,
				).then((r) => r.blob());

				const uploadedUrl =
					await this.photosProcessingService.uploadPicture(
						imageBlob,
						filePathAndName,
					);

				if (uploadedUrl) {
					profileForm_onlyUpdatedValues.userAttachedPhotoURL =
						uploadedUrl;
				} else {
					this.notificationService.warn(
						"Профилната снимка не е обновена",
					);
				}
			} catch {
				this.notificationService.warn(
					"Профилната снимка не е обновена",
				);
			}
		}

		const response: ResponseObject =
			await this.profileService.updateProfile(
				profileForm_onlyUpdatedValues,
				profileForm_values,
				this.userId,
			);

		if (response?.message) {
			this.notificationService.success(response.message);
		} else if (response?.errorMessage) {
			this.notificationService.warn(response.errorMessage);
		}

		this.spinnerService.hide("updateProfileLoading");

		this.updateProfile_cancel_returnToList();
	}

	updateProfile_cancel_returnToList(cancelled: boolean = false) {
		if (cancelled) {
			this.notificationService.info(
				"Обновяването на профила е отказано.",
			);
		}
		if (this.isAdminEndpointSig()) {
			this.router.navigate(["/admin/users"]);
		} else {
			this.router.navigate(["/profile"]);
		}
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
