import {
    Component,
    inject,
    signal,
    computed,
    effect,
    afterNextRender, // Corrected: Use afterNextRender for one-time setup
    ChangeDetectionStrategy,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router, ActivatedRoute } from "@angular/router";
import {
    FormBuilder,
    FormGroup,
    ReactiveFormsModule,
    Validators,
} from "@angular/forms";
import { toSignal } from "@angular/core/rxjs-interop";
import { Auth, authState } from "@angular/fire/auth";
import { ProfileAddressesService } from "../../../services/addresses.service";
import { ProfilePersonalDetailsService } from "../../../services/personal-details.service";
import {
    Address,
    SharedData,
    User,
} from "@shared/models/index.models";
import { NgxSpinnerModule, NgxSpinnerService } from "ngx-spinner";
import { NotificationService } from "@core/services/notification.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { StateService } from "@core/services/state.service";
import { AddressFormComponent } from "@shared/ui/address-form/address-form.component";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";
import { MatIconModule } from "@angular/material/icon";
import { FormKeyboardShortcutsDirective } from "@shared/directives/form-keyboard-shortcuts.directive";

@Component({
    selector: "app-profile-addresses-edit-or-new",
    standalone: true,
    templateUrl: "./edit.component.html",
    styleUrls: ["./edit.component.scss"],
    imports: [
        CommonModule,
        NgxSpinnerModule,
        ReactiveFormsModule,
        AddressFormComponent,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatCardModule,
        MatIconModule,
        FormKeyboardShortcutsDirective
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileAddressesEditOrNewComponent {
    // --- Services ---
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly auth = inject(Auth);
    private readonly addresses = inject(ProfileAddressesService);
    private readonly profileService = inject(ProfilePersonalDetailsService);
    private readonly spinner = inject(NgxSpinnerService);
    private readonly notify = inject(NotificationService);
    private readonly helperFunctions = inject(HelperFunctionsService);
    private readonly fb = inject(FormBuilder);
    private readonly stateService = inject(StateService);

    // --- Signals/auth/route ---
    user = toSignal(authState(this.auth), { initialValue: null });
    uid = computed(() => this.user()?.uid ?? null);
    paramMap = toSignal(this.route.paramMap, {
        initialValue: this.route.snapshot.paramMap,
    });
    addressId = computed(() => this.paramMap().get("id"));
    isNew = computed(() => !this.addressId());

    // --- UI strings ---
    addressSaveLoadingText = computed(() =>
        this.isNew() ? "Адреса се създава..." : "Адреса се обновява...",
    );
    addressLoadingDataText = "Детайлите за адреса се зареждат...";

    // --- Form ---
    addressForm: FormGroup;
    readonly validationMessages = {
        fullName: [{ type: "required", message: "Името е задължително." }],
        email: [
            { type: "required", message: "Имейлът е задължителен." },
            { type: "email", message: "Моля, въведете валиден имейл." },
        ],
        phoneNumber: [
            {
                type: "required",
                message: "Телефонният номер е задължителен.",
            },
        ],
    };

    // --- Data + loading ---
    addressData = signal<Address | null>(null);
    loading = signal<boolean>(true);

    constructor() {
        this.addressForm = this.fb.group({
            fullName: ["", Validators.required],
            email: ["", [Validators.required, Validators.email]],
            phoneNumber: ["", Validators.required],
            address: [null, Validators.required],
        });

        this.spinner.show("addressLoadingData");

        // Load data whenever uid or route param changes
        effect(
            async () => {
                const uid = this.uid();
                if (uid === null) {
                    return; 
                }
                
                if (!uid) {
                    this.notify.warn("Моля, влезте в профила си, за да управлявате адреси.");
                    this.router.navigate(["/auth/login"]);
                    this.loading.set(false);
                    return;
                }
                
                this.loading.set(true);

                try {
                    const data = this.isNew()
                        ? await this.loadDefaultData(uid)
                        : await this.loadExistingData(uid, this.addressId()!);
                    
                    if (data) {
                        this.addressData.set(data);
                        this.patchForm(data);
                    }
                } catch (err) {
                    console.error("Failed to load address data", err);
                    this.notify.warn(
                        "Адресът не може да бъде зареден. Моля опитайте отново.",
                    );
                    this.router.navigate(["/profile/addresses"]);
                } finally {
                    this.loading.set(false);
                    // FIX: Hide the spinner here to guarantee it runs after loading is complete
                    this.spinner.hide("addressLoadingData");
                }
            },
            { allowSignalWrites: true },
        );

        // FIX: Use afterNextRender for one-time UI setup after the first render.
        afterNextRender(() => {
            this.stateService.setData({
                matCardTitle: this.isNew() ? "Нов адрес" : "Редактирай адрес",
            });
        });
    }
    
    private async loadDefaultData(uid: string): Promise<Address> {
        const profile = await this.profileService.getProfile(uid);
        const user = this.user();
        const userData = (profile as User) ?? {};

        const email = userData.email || user?.email || "";
        const phoneNumber = userData.phoneNumber || user?.phoneNumber || "";
        const displayName = userData.displayName || user?.displayName ||
            `${userData.firstName ?? ""} ${userData.lastName ?? ""}`.trim();

        return {
            fullName: displayName,
            email: email,
            phoneNumber: phoneNumber,
            country: "България",
            municipality: userData.municipality ?? "",
            district: userData.district ?? "",
            place: userData.place ?? "",
            placeDistrictMunicipality:
                this.helperFunctions.constructPlace(userData) ?? "",
            postCode: userData.postCode ?? null,
            neighborhood: (userData as User).neighborhood ?? "",
            street: (userData as User).street ?? "",
            streetNumber: (userData as User).streetNumber ?? null,
            floor: (userData as User).floor ?? null,
        };
    }

    private async loadExistingData(uid: string, id: string): Promise<Address | null> {
        if (!id) {
            this.notify.warn("Невалиден адрес.");
            this.router.navigate(["/profile/addresses"]);
            return null;
        }
        const data = await this.addresses.getAddress(uid, id);
        if (!data) {
            this.notify.warn("Адреса не може да бъде зареден.");
            this.router.navigate(["/profile/addresses"]);
            return null;
        }
        return data;
    }

    private patchForm(data: Address) {
        const addressSubForm = {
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
        };
        this.addressForm.patchValue(
            {
                fullName: data.fullName,
                email: data.email,
                phoneNumber: data.phoneNumber,
                address: addressSubForm,
            },
            { emitEvent: false },
        );
    }

    async saveAddress() {
        const uid = this.uid();
        if (!uid) return;

        if (this.addressForm.invalid) {
            this.addressForm.markAllAsTouched();
            this.helperFunctions.focusOnInvalidFormControl(this.addressForm);
            return;
        }

        const formValue = this.addressForm.getRawValue();
        const finalAddressData: Address = {
            ...formValue.address,
            fullName: formValue.fullName,
            email: formValue.email,
            phoneNumber: formValue.phoneNumber,
        };

        this.spinner.show("addressSaveLoading");
        try {
            if (this.isNew()) {
                await this.addresses.createAddress(uid, finalAddressData);
                this.notify.success("Адресът е добавен");
				this.router.navigate(["/profile/addresses"]);
            } else {
                const id = this.addressId();
                if (!id) return;

                const updatedValues = this.helperFunctions.getChangedFields(
                    this.addressData()!,
                    finalAddressData,
                );

                if (Object.keys(updatedValues).length > 0) {
                    await this.addresses.updateAddress(uid, id, updatedValues);
                    this.notify.success("Адресът е обновен");
					this.router.navigate(["/profile/addresses"]);
                } else {
                    this.notify.info("Няма направени промени.");
                }
            }
            
        } catch (error) {
            console.error("Failed to save address:", error);
            this.notify.warn("Грешка при запис на адреса.");
        } finally {
            this.spinner.hide("addressSaveLoading");
        }
    }

    cancel(notify: boolean = true) {
        if (notify) {
            this.notify.info(
                this.isNew()
                    ? "Създаването на адреса е отказано."
                    : "Промените са отказани.",
            );
        }
        this.router.navigate(["/profile/addresses"]);
    }

    ngOnDestroy() {
        this.stateService.setData(new SharedData());
    }
}
