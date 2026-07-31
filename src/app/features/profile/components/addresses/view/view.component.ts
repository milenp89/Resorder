import {
	Component,
	inject,
	signal,
	effect,
	afterRenderEffect,
	ChangeDetectionStrategy,
	DestroyRef,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { from } from "rxjs";
import { take, filter, concatMap, switchMap, tap } from "rxjs/operators";
import { DialogService } from "@core/services/dialog.service";
import { ProfileAddressesService } from "../../../services/addresses.service";
import { AuthService } from "@core/services/auth.service";
import { NotificationService } from "@core/services/notification.service";
import { StateService } from "@core/services/state.service";
import { SharedData } from "@shared/models/index.models";
import { Address } from "@shared/models/address.model";
import { NgxSpinnerModule, NgxSpinnerService } from "ngx-spinner";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { MatCardModule } from "@angular/material/card";
import { MatIconModule } from "@angular/material/icon";
import { MatButtonModule } from "@angular/material/button";

type ProfileAddressWithId = Address & { id: string; default?: boolean };

@Component({
	selector: "app-profile-addresses-view",
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		MatCardModule,
		MatButtonModule,
		MatIconModule,
		NgxSpinnerModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileAddressesViewComponent {
	// Services
	private readonly router = inject(Router);
	private readonly dialogService = inject(DialogService);
	private readonly addressService = inject(ProfileAddressesService);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);
	private readonly authService = inject(AuthService);
	private readonly destroyRef = inject(DestroyRef);

	// Auth user as a signal

	private readonly userId: string = this.authService.userId();

	// Local state signals
	listOfAddresses = signal<ProfileAddressWithId[]>([]);
	loading = signal<boolean>(true);

	constructor() {
		// Show spinner immediately
		this.spinnerService.show();

		// Subscribe to addresses whenever the user changes
		effect(() => {
			if (this.userId) {
				this.addressService
					.getAddresses(this.userId)
					.pipe(takeUntilDestroyed(this.destroyRef))
					.subscribe({
						next: (res) => {
							// Normalize 'default' to a strict boolean to fix type incompatibility
							const normalized: ProfileAddressWithId[] = (
								res ?? []
							).map((a: any) => ({
								...a,
								default: a?.default === true,
							}));
							this.listOfAddresses.set(normalized);
							this.loading.set(false);
						},
						error: (error) => {
							console.error(
								`Failed to load addresses for <${this.userId}> at <${location.href}>:`,
								error,
							);
							this.notificationService.warn(
								"Адресите не може да бъдат показани",
							);
							this.listOfAddresses.set([]);
							this.loading.set(false);
							this.router.navigate(["/home"]);
						},
					});
			} else {
				// Not authenticated
				this.listOfAddresses.set([]);
				this.loading.set(false);
			}
		});

		// Cross-component side effects after render
		afterRenderEffect(() => {
			this.stateService.setData({ matCardTitle: "Преглед на адресите" });
			// Hide spinner after first render where we know loading state
			if (!this.loading()) {
				this.spinnerService.hide();
			}
		});
	}

	newAddress() {
		this.router.navigate(["/profile/addresses/new"]);
	}

	updateAddress(addressData: Address, id: string) {
		this.router.navigate(["/profile/addresses/edit", id]);
	}

	deleteAddress(id: string) {
		if (!this.userId) return;

		const firstMsg = "Изтрий адреса?";
		const secondMsg = "Сигурни ли сте, че искате да изтриете адреса?";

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
					from(this.addressService.deleteAddress(this.userId, id)),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success("Адреса е изтрит");
					} else {
						this.notificationService.warn("Адреса не е изтрит");
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}

	setDefaultAddress(id: string) {
		if (!this.userId) return;

		const msg = "Промени основния адрес?";

		this.dialogService
			.openConfirmDialog(msg)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				switchMap(() =>
					from(
						this.addressService.setDefaultAddress(this.userId, id),
					),
				),
				tap((ok) => {
					if (ok) {
						this.notificationService.success(
							"Основният адрес е обновен",
						);
					} else {
						this.notificationService.warn(
							"Основният адрес не е обновен",
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();

		return true;
	}
	structureAddress(address: Address) {
		const district = address.district ? `${address.district}, ` : "";
		const place = address.place;
		const municipality = address.municipality
			? ` (${address.municipality})`
			: "";
		const neighborhood = address.neighborhood
			? `, ${address.neighborhood}`
			: "";
		const streetText = address.street
			? `, ${address.street}` +
				(address.streetNumber ? ` № ${address.streetNumber}` : "")
			: "";
		const floor = address.floor ? `, ет. ${address.floor}` : "";
		const postCode = address.postCode ? `, ${address.postCode}` : "";

		const fullAddressText = `${district}${place}${municipality}${neighborhood}${streetText}${floor}${postCode}`;
		return fullAddressText;
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
