import {
	Component,
	OnInit,
	OnDestroy,
	ChangeDetectionStrategy,
	inject,
	DestroyRef,
	signal,
	computed,
	effect,
	Signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { NgxSpinnerModule, NgxSpinnerService } from "ngx-spinner";
import { Router } from "@angular/router";
import { AuthService } from "@core/services/auth.service";
import { DialogService } from "@core/services/dialog.service";
import { ProfilePersonalDetailsService } from "../../../services/personal-details.service";
import { PhotosProcessingService } from "@core/services/photos-processing.service";
import { SharedData, User } from "@shared/models/index.models";
import { NotificationService } from "@core/services/notification.service";
import { StateService } from "@core/services/state.service";
import {
	from,
	filter,
	take,
	concatMap,
	switchMap,
	tap,
	of,
	iif,
	map,
} from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";

@Component({
	selector: "app-profile-personal-details-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		NgxSpinnerModule,
		MatCardModule,
		MatButtonModule,
		MatIconModule,
		NgxSpinnerModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePersonalDetailsViewComponent implements OnInit, OnDestroy {
	private readonly authService = inject(AuthService);
	private readonly profileService = inject(ProfilePersonalDetailsService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly dialogService = inject(DialogService);
	private readonly photosProcessingService = inject(PhotosProcessingService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly authUser: User | null = this.authService.currentUser();
	private readonly userId: string = this.authService.userId();

	// Signals
	readonly profileData = signal<User | null>(null);
	readonly profilePictureUrl = signal<string>(
		"/assets/dummy-user-profile-picture.png",
	);

	// *** MODIFICATION START ***
	// NEW: Computed signal to determine if the image should be clickable.
	// This centralizes the logic, removing it from the HTML template.
	readonly isImageClickable: Signal<boolean> = computed(() => {
		const pd = this.profileData();
		if (!pd) {
			// If there's no profile data, it's not clickable.
			return false;
		}

		// The image is clickable if:
		// 1. The user has explicitly chosen to use an attached photo.
		// OR
		// 2. The user has NO photo at all from any provider (and should be able to upload one).
		return pd.useUserAttachedPhoto || !pd.providerPhotoURL;
	});
	// *** MODIFICATION END ***

	// Derived value as a computed signal
	readonly place = computed(() => {
		const pd = this.profileData();
		if (!pd) return "";
		const { place, district, municipality } = pd;
		if (place && district && municipality) {
			const municipalityPart =
				district !== municipality ? ` | ${municipality}` : "";
			return `${place} (${district}${municipalityPart})`;
		}
		return "";
	});

	// Automatically update the profilePictureUrl whenever profileData changes
	private readonly profilePictureEffect = effect(() => {
		const pd = this.profileData();
		if (!pd) return;
		if (pd.useUserAttachedPhoto && pd.userAttachedPhotoURL) {
			this.profilePictureUrl.set(pd.userAttachedPhotoURL);
		} else if (pd.providerPhotoURL) {
			this.profilePictureUrl.set(pd.providerPhotoURL);
		} else if (pd.userAttachedPhotoURL) {
			this.profilePictureUrl.set(pd.userAttachedPhotoURL);
		} else {
			this.profilePictureUrl.set(
				"/assets/dummy-user-profile-picture.png",
			);
		}
	});

	ngOnInit(): void {
		this.spinnerService.show();
		this.stateService.setData({ matCardTitle: "Преглед на профила" });

		this.getProfile();
	}

	updateUserProfile = () => {
		this.router.navigate(["/profile/edit"]);
	};

	async getProfile() {
		const userId = this.userId;
		try {
			const userData = await this.profileService.getProfile(userId);

			if (userData) {
				this.profileData.set(userData);
			} else {
				if (this.authUser) {
					this.profileData.set(this.authUser);
				} else {
					this.notificationService.warn(
						"Профила не може да бъде зареден.",
					);
					this.router.navigate(["/logout"]);
					this.spinnerService.hide();
					return;
				}
			}

			// profilePictureUrl updates automatically via effect above
			this.spinnerService.hide();
		} catch (error) {
			console.error(
				`User with UID <${userId}> is trying to access <${location.href}>. The error received is:`,
				error,
			);
			this.notificationService.warn(
				"Профила не може да бъде зареден. Моля опитайте отново",
			);
			this.router.navigate(["/home"]);
			this.spinnerService.hide();
		}
	}

	cropAndSaveImage = (imageChangeEvent: Event) => {
		const filePathAndName = `images/profilePhotos/${this.userId}`;

		this.dialogService
			.openCropAndSaveImageDialog({ imageChangeEvent, rounded: true })
			.afterClosed()
			.pipe(
				take(1),
				filter((imageBlob): imageBlob is Blob => !!imageBlob),
				switchMap((imageBlob) =>
					from(
						this.photosProcessingService.uploadPicture(
							imageBlob,
							filePathAndName,
						),
					),
				),
				switchMap((profilePictureUrl) =>
					iif(
						() => !!profilePictureUrl,
						from(
							this.profileService.update_userAttachedPhotoURL(
								profilePictureUrl as string,
							),
						).pipe(
							map((ok) => ({
								ok,
								profilePictureUrl: profilePictureUrl as string,
							})),
						),
						of({ ok: false, profilePictureUrl: "" }),
					),
				),
				switchMap(({ ok, profilePictureUrl }) =>
					iif(
						() => ok,
						from(this.getProfile()).pipe(
							map(() => ({ ok, profilePictureUrl })),
						),
						of({ ok, profilePictureUrl }),
					),
				),
				tap(({ ok }) => {
					if (ok) {
						this.notificationService.success(
							"Профилната снимка е обновена",
						);
					} else {
						this.notificationService.warn(
							"Профилната снимка не е обновена. Моля опитайте отново",
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	};

	public onImageLoadError() {
		// Force a fallback image if the current URL fails
		this.profilePictureUrl.set("/assets/dummy-user-profile-picture.png");
	}

	public deleteUserProfile() {
		const firstMsg = "Изтрий профила и всички свързани с него данни?";
		const secondMsg = "Сигурни ли сте, че искате да изтриете профила си?";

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
					from(this.profileService.deleteUserProfile(this.userId)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							"Вашият профил беше изтрит успешно.",
						);
						this.router.navigate(["/logout"]);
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
