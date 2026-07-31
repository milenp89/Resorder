import {
	Component,
	HostListener,
	OnInit,
	ChangeDetectionStrategy,
	ChangeDetectorRef,
	DestroyRef,
	effect,
	input,
	inject,
	output,
	signal,
	Signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ReactiveFormsModule, FormGroup } from "@angular/forms";
import { Router } from "@angular/router";
import { Observable } from "rxjs";

import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { ScrollingModule } from "@angular/cdk/scrolling";

import {
	Country,
	EditOrNew,
	Place,
	Neighborhood,
	Street,
	ValueAndText,
	FormControlValues,
	EditOrNewEmitEvent,
} from "@shared/models/index.models";

import countriesJson from "@assets/countries.json";
import districtsJson from "@assets/districts.json";
import municipalitiesJson from "@assets/municipalities.json";
import placesJson from "@assets/places.json";
import neighborhoodsJson from "@assets/neighborhoods.json";
import streetsJson from "@assets/streets.json";

import formControlValuesJson from "./form-control-values.json";

import { EditOrNewFormService } from "@core/services/form-helper/edit-or-new-form.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { NotificationService } from "@core/services/notification.service";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ImageViewEditCropComponent } from "../image-view-edit-crop/image-view-edit-crop.component";
import { NgxSpinnerModule } from "ngx-spinner";

@Component({
	selector: "edit-or-new-form",
	templateUrl: "./edit-or-new-form.component.html",
	styleUrls: ["./edit-or-new-form.component.scss"],
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatCardModule,
		MatFormFieldModule,
		MatInputModule,
		MatAutocompleteModule,
		MatSlideToggleModule,
		MatSelectModule,
		MatButtonModule,
		MatIconModule,
		ScrollingModule,
		ImageViewEditCropComponent,
		NgxSpinnerModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditOrNewFormComponent implements OnInit {
	// Functional DI
	private readonly router = inject(Router);
	private readonly formService = inject(EditOrNewFormService);
	private readonly notificationService = inject(NotificationService);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly cdr = inject(ChangeDetectorRef);
	private readonly destroyRef = inject(DestroyRef);

	constructor() {
		// React to input changes with signal-based effect instead of ngOnChanges
		effect(() => {
			const currentData = this.editOrNewData();
			if (currentData !== null && currentData !== undefined) {
				this.generateFormAndValidationMessages();
			}
		});
	}

	image_title = "Изображение на артикула";
	image_placeholder = "Изображение на артикула";

	isNewEntity: boolean = this.router.url.split("?")[0].endsWith("/new"); // Check if the entity is New or is to be Updated
	isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");

	formControlValues: FormControlValues =
		formControlValuesJson as FormControlValues;

	readonly districts: Signal<string[]> = signal(districtsJson as string[]);
	readonly municipalities: Signal<string[]> = signal(
		municipalitiesJson as string[],
	);
	readonly countries: Signal<Country[]> = signal(countriesJson as Country[]);
	readonly places: Signal<Place[]> = signal(placesJson as Place[]);
	readonly neighborhoods: Signal<Neighborhood[]> = signal(
		neighborhoodsJson as Neighborhood[],
	);
	readonly streets: Signal<Street[]> = signal(streetsJson as Street[]);

	street_basedOn_place_or_postCode: Street[] = [];
	floors: number[] = this.formService.getFloorsOptions();

	neighborhood_basedOn_place: Neighborhood[] = [];

	country_options: Country[] = [];
	district_options: string[] = this.districts();
	municipality_options: string[] = this.municipalities();
	place_options: Place[] = [];
	neighborhood_options: string[] = [];
	postCode_options: string[] = [];
	street_options: string[] = [];
	floor_options: number[] = [];

	country_scroll_height!: string;
	district_scroll_height!: string;
	municipality_scroll_height!: string;
	place_scroll_height!: string;
	neighborhood_scroll_height!: string;
	postCode_scroll_height!: string;
	street_scroll_height!: string;
	floor_scroll_height!: string;

	genders: ValueAndText[] = [
		{ value: "male", text: "Мъж" },
		{ value: "female", text: "Жена" },
	]; // Needed for Profile form.

	roles: ValueAndText[] = [
		{ value: "user", text: "Потребител" },
		{ value: "admin", text: "Администратор" },
		{ value: "company_owner", text: "Собственик на компания" },
	]; // Needed for Profile form.

	useUserAttachedPhoto_SliderTexts = {
		true: "Забрани използване на снимка качена от потребителя",
		false: "Разреши използване на снимка качена от потребителя",
	};

	profilePictureUrl: string = "";

	// Signal-based inputs
	editOrNewData = input.required<EditOrNew>();
	editOrNewComponentType = input.required<string>();
	editOrNewLoadingText = input<string>("Обновяване...");
	editOrNewFallbackImage = input<string>("");

	// companies$ used in template as companies$ | async
	readonly companiesSig = input<Observable<string[]> | null>(null);
	get companies$(): Observable<string[]> | null {
		return this.companiesSig();
	}

	public editOrNewForm!: FormGroup;
	public editOrNewFormValidationMessages: any;

	// Modern outputs
	formSaved = output<EditOrNewEmitEvent>();
	formCancelled = output<boolean>();
	searchParentCompanies = output<string>();

	@HostListener("document:keydown", ["$event"]) onKeydownHandler(
		event: KeyboardEvent,
	) {
		const isMatContainerOpened =
			document.getElementsByTagName("mat-dialog-container").length > 0;
		if (event.key === "Escape" && !isMatContainerOpened) {
			this.cancel();
		}
		if (document && document.activeElement) {
			const isDetailsTextareaOnFocus =
				document.activeElement.id === "formControl-details";
			const isCancelButtonOnFocus =
				document.activeElement.id === "cancel-button";
			const isSaveButtonOnFocus =
				document.activeElement.id === "save-button";
			const isMatSelect =
				document.activeElement.nodeName === "MAT-SELECT";

			if (
				event.key === "Enter" &&
				!isMatContainerOpened &&
				!isDetailsTextareaOnFocus &&
				!isCancelButtonOnFocus &&
				!isSaveButtonOnFocus &&
				!isMatSelect
			) {
				this.save();
			}
		}
	}

	ngOnInit(): void {
		// Initialization handled via signal effect on editOrNewData()
	}

	private setupSubscriptions() {
		// Auto-unsubscribe via takeUntilDestroyed
		this.editOrNewForm
			.get("country")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null && this.countryValueChange_actions(v as string),
			);

		this.editOrNewForm
			.get("district")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null && this.districtValueChange_actions(v as string),
			);

		this.editOrNewForm
			.get("municipality")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null &&
					this.municipalityValueChange_actions(v as string),
			);

		this.editOrNewForm
			.get("placeDistrictMunicipality")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null &&
					this.placeDistrictMunicipalityValueChange_actions(
						v as string,
					),
			);

		this.editOrNewForm
			.get("neighborhood")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null &&
					this.neighborhoodValueChange_actions(v as string),
			);

		this.editOrNewForm
			.get("street")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(
				(v) =>
					v !== null && this.streetValueChange_actions(v as string),
			);

		this.editOrNewForm
			.get("floor")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((v) => this.floorValueCheck_actions(v as any));
	}

	private scheduleScrollHeightRecalc() {
		queueMicrotask(() => {
			this.setScrollHeight();
			this.cdr.detectChanges();
		});
	}

	async generateFormAndValidationMessages() {
		const res = await this.formService.getEditOrNewForm(
			this.editOrNewData(),
			this.editOrNewComponentType(),
		);
		this.editOrNewForm = res.editOrNewForm;
		this.editOrNewFormValidationMessages = res.formValidationMessages;

		if (this.editOrNewForm) {
			this.setupSubscriptions();

			// Perform initial value-driven actions after the form is ready
			queueMicrotask(() => {
				const f = this.editOrNewForm;
				this.countryValueChange_actions(
					f.get("country")!.value as string,
				);
				this.districtValueChange_actions(
					f.get("district")!.value as string,
				);
				this.municipalityValueChange_actions(
					f.get("municipality")!.value as string,
				);
				this.placeDistrictMunicipalityValueChange_actions(
					f.get("placeDistrictMunicipality")!.value as string,
				);
				this.neighborhoodValueChange_actions(
					f.get("neighborhood")!.value as string,
				);
				this.streetValueChange_actions(
					f.get("street")!.value as string,
				);
				this.floorValueCheck_actions(f.get("floor")!.value as any);
				this.setScrollHeight();
				this.cdr.detectChanges();
			});
		}
		// Manually trigger change detection to make the form appear.
		this.cdr.detectChanges();
	}

	countryValueChange_actions(country: string) {
		const status = this.editOrNewForm.get("country")!.status;

		if (status !== "DISABLED") {
			if (
				this.editOrNewComponentType() !== "Address" &&
				this.editOrNewComponentType() !== "Company"
			) {
				const search = (country ?? "").toLowerCase();

				this.country_options = search
					? this.countries().filter(
							(val) =>
								(val.nationality_long_bg ?? "")
									.toLowerCase()
									.includes(search) ||
								(val.nationality_long_en ?? "")
									.toLowerCase()
									.includes(search) ||
								(val.iso_alpha2 ?? "")
									.toLowerCase()
									.includes(search) ||
								(val.iso_alpha3 ?? "")
									.toLowerCase()
									.includes(search),
						)
					: this.countries();

				if (country === "Bulgaria" || country === "България") {
					this.editOrNewForm
						.get("placeDistrictMunicipality")
						?.enable();
					this.editOrNewForm.get("district")?.enable();
					this.editOrNewForm.get("municipality")?.enable();
					this.editOrNewForm.get("postCode")?.enable();
				} else {
					this.editOrNewForm.get("district")?.reset();
					this.editOrNewForm.get("district")?.disable();
					this.editOrNewForm.get("municipality")?.reset();
					this.editOrNewForm.get("municipality")?.disable();
					this.editOrNewForm
						.get("placeDistrictMunicipality")
						?.reset();
					this.editOrNewForm
						.get("placeDistrictMunicipality")
						?.disable();
					this.editOrNewForm.get("postCode")?.reset();
					this.editOrNewForm.get("postCode")?.disable();
					this.editOrNewForm.get("neighborhood")?.reset();
					this.editOrNewForm.get("neighborhood")?.disable();
					this.editOrNewForm.get("street")?.reset();
					this.editOrNewForm.get("street")?.disable();
					this.editOrNewForm.get("streetNumber")?.reset();
					this.editOrNewForm.get("streetNumber")?.disable();
					this.editOrNewForm.get("floor")?.reset();
					this.editOrNewForm.get("floor")?.disable();
					// Reset the options only when a non-Bulgaria country is typed
					this.place_options = this.places();
					this.district_options = this.districts();
					this.municipality_options = this.municipalities();
				}
				this.scheduleScrollHeightRecalc();
			}
		}
	}

	districtValueChange_actions(district: string) {
		const status = this.editOrNewForm.get("district")!.status;

		if (status !== "DISABLED") {
			if (status === "INVALID") {
				const search = (district ?? "").toLowerCase();
				this.district_options = search
					? this.districts().filter((val) =>
							val.toLowerCase().includes(search),
						)
					: this.districts();

				this.editOrNewForm.get("municipality")?.reset();
				this.editOrNewForm.get("placeDistrictMunicipality")?.reset();
				this.editOrNewForm.get("postCode")?.reset();
				this.editOrNewForm.get("neighborhood")?.reset();
				this.editOrNewForm.get("neighborhood")?.disable();
				this.editOrNewForm.get("street")?.reset();
				this.editOrNewForm.get("street")?.disable();
				this.editOrNewForm.get("streetNumber")?.reset();
				this.editOrNewForm.get("streetNumber")?.disable();
				this.editOrNewForm.get("floor")?.reset();
				this.editOrNewForm.get("floor")?.disable();
				this.place_options = this.places();
				this.municipality_options = this.municipalities();
			} else if (status === "VALID") {
				this.district_options = this.districts().filter(
					(val) => val === district,
				);

				this.place_options = this.places().filter(
					(val) => val.district === district,
				);

				this.municipality_options = [
					...new Set(
						this.place_options
							.filter((val) => val.district === district)
							.map((val) => val.municipality),
					),
				];
			}

			this.scheduleScrollHeightRecalc();
		}
	}

	municipalityValueChange_actions(municipality: string = "") {
		const status = this.editOrNewForm.get("municipality")!.status;
		const status_district = this.editOrNewForm.get("district")!.status;

		if (status !== "DISABLED") {
			if (status === "INVALID") {
				this.editOrNewForm.get("placeDistrictMunicipality")?.reset();
				this.editOrNewForm.get("postCode")?.reset();
				this.editOrNewForm.get("neighborhood")?.reset();
				this.editOrNewForm.get("neighborhood")?.disable();
				this.editOrNewForm.get("street")?.reset();
				this.editOrNewForm.get("street")?.disable();
				this.editOrNewForm.get("streetNumber")?.reset();
				this.editOrNewForm.get("streetNumber")?.disable();
				this.editOrNewForm.get("floor")?.reset();
				this.editOrNewForm.get("floor")?.disable();

				if (status_district === "VALID") {
					const district = this.editOrNewForm.get("district")!
						.value as string;
					this.place_options = this.places().filter(
						(val) => val.district === district,
					);
					const search = (municipality ?? "").toLowerCase();
					this.municipality_options = [
						...new Set(
							this.place_options
								.filter((val) => val.district === district)
								.filter((val) =>
									val.municipality
										.toLowerCase()
										.includes(search),
								)
								.map((val) => val.municipality),
						),
					];
				} else {
					if (municipality) {
						const search = (municipality ?? "").toLowerCase();
						this.municipality_options = [
							...new Set(
								this.place_options
									.filter((val) =>
										val.municipality
											.toLowerCase()
											.includes(search),
									)
									.map((val) => val.municipality),
							),
						];
					} else {
						this.municipality_options = this.municipalities();
					}
				}
			} else if (status === "VALID") {
				this.place_options = this.places().filter(
					(val) => val.municipality === municipality,
				);

				this.municipality_options = this.municipalities().filter(
					(val) => val === municipality,
				);

				this.district_options = [
					...new Set(
						this.places()
							.filter((val) => val.municipality === municipality)
							.map((val) => val.district),
					),
				];

				const district_based_on_municipality =
					this.district_options.length === 1
						? this.district_options[0]
						: null;

				this.editOrNewForm
					.get("district")
					?.setValue(district_based_on_municipality, {
						emitEvent: false,
					});
			}

			this.scheduleScrollHeightRecalc();
		}
	}

	placeDistrictMunicipalityValueChange_actions(
		placeDistrictMunicipality: string,
	) {
		const status = this.editOrNewForm.get(
			"placeDistrictMunicipality",
		)!.status;
		if (status !== "DISABLED") {
			const status_district = this.editOrNewForm.get("district")!.status;
			const status_municipality =
				this.editOrNewForm.get("municipality")!.status;

			if (status === "INVALID") {
				const municipality = this.editOrNewForm.get("municipality")!
					.value as string;
				const district = this.editOrNewForm.get("district")!
					.value as string;
				const search = (placeDistrictMunicipality ?? "").toLowerCase();

				if (
					status_municipality === "VALID" &&
					status_district === "VALID"
				) {
					this.place_options = this.places()
						.filter((val) => val.district === district)
						.filter((val) => val.municipality === municipality)
						.filter((val) =>
							(val.placeDistrictMunicipality ?? "")
								.toLowerCase()
								.includes(search),
						);
				} else if (status_district === "VALID") {
					this.place_options = this.places()
						.filter((val) => val.district === district)
						.filter((val) =>
							(val.placeDistrictMunicipality ?? "")
								.toLowerCase()
								.includes(search),
						);
				} else {
					this.place_options = search
						? this.places().filter((val) =>
								(val.placeDistrictMunicipality ?? "")
									.toLowerCase()
									.includes(search),
							)
						: this.places();
				}

				this.editOrNewForm.get("postCode")?.reset();
				this.editOrNewForm.get("neighborhood")?.reset();
				this.editOrNewForm.get("neighborhood")?.disable();
				this.editOrNewForm.get("street")?.reset();
				this.editOrNewForm.get("street")?.disable();
				this.editOrNewForm.get("streetNumber")?.reset();
				this.editOrNewForm.get("streetNumber")?.disable();
				this.editOrNewForm.get("floor")?.reset();
				this.editOrNewForm.get("floor")?.disable();
				this.district_options = this.districts();
				this.municipality_options = this.municipalities();
			} else if (status === "VALID") {
				this.place_options = this.places().filter(
					(val) =>
						val.placeDistrictMunicipality ===
						placeDistrictMunicipality,
				);

				// derive place, district, municipality based on selected placeDistrictMunicipality
				const pdmArr = this.places().filter(
					(val) =>
						val.placeDistrictMunicipality ===
						placeDistrictMunicipality,
				);

				const place_based_on_pdm =
					pdmArr.length === 1 ? pdmArr[0].place : null;
				const district_based_on_pdm =
					pdmArr.length === 1 ? pdmArr[0].district : "";
				const municipality_based_on_pdm =
					pdmArr.length === 1 ? pdmArr[0].municipality : "";

				this.editOrNewForm
					.get("place")
					?.setValue(place_based_on_pdm, { emitEvent: false });
				this.editOrNewForm
					.get("district")
					?.setValue(district_based_on_pdm, { emitEvent: false });
				this.editOrNewForm
					.get("municipality")
					?.setValue(municipality_based_on_pdm, { emitEvent: false });

				this.district_options = [district_based_on_pdm];
				this.municipality_options = [municipality_based_on_pdm];

				const placeNoTitle = placeDistrictMunicipality
					.split("(")[0]
					.replace(/гр. /, "")
					.trim();
				this.neighborhood_basedOn_place = this.neighborhoods().filter(
					(val) => val.place === placeNoTitle,
				);

				if (this.neighborhood_basedOn_place.length > 0) {
					this.editOrNewForm.get("neighborhood")?.enable();
					this.neighborhoodValueChange_actions(
						this.editOrNewForm.get("neighborhood")!.value as string,
					);
				} else {
					this.editOrNewForm.get("neighborhood")?.reset();
					this.editOrNewForm.get("neighborhood")?.disable();
				}

				this.editOrNewForm.get("street")?.enable();
				this.editOrNewForm.get("streetNumber")?.enable();
				this.editOrNewForm.get("floor")?.enable();
			}

			this.scheduleScrollHeightRecalc();
		}
	}

	neighborhoodValueChange_actions(neighborhood: string) {
		const status = this.editOrNewForm.get("neighborhood")!.status;
		if (status !== "DISABLED") {
			const search = (neighborhood ?? "").toLowerCase();
			this.neighborhood_options = search
				? this.neighborhood_basedOn_place
						.filter((val) =>
							(val.neighborhood ?? "")
								.toLowerCase()
								.includes(search),
						)
						.map((val) => val.neighborhood)
				: this.neighborhood_basedOn_place.map(
						(val) => val.neighborhood,
					);

			this.scheduleScrollHeightRecalc();
		}
	}

	streetValueChange_actions(street: string) {
		const status = this.editOrNewForm.get("street")!.status;
		if (status !== "DISABLED") {
			const search = (street ?? "").toLowerCase();
			this.street_options = search
				? this.street_basedOn_place_or_postCode
						.filter((val) =>
							(val.street ?? "").toLowerCase().includes(search),
						)
						.map((val) => val.street)
				: this.street_basedOn_place_or_postCode.map(
						(val) => val.street,
					);
			if (street) {
				this.editOrNewForm.get("streetNumber")?.enable();
			} else {
				this.editOrNewForm.get("streetNumber")?.reset();
				this.editOrNewForm.get("streetNumber")?.disable();
			}
			this.scheduleScrollHeightRecalc();
		}
	}

	floorValueCheck_actions(floor: string | number) {
		const status = this.editOrNewForm.get("street")!.status;
		if (status !== "DISABLED") {
			this.floor_options = this.floors;
			if (floor !== null && floor !== undefined && floor !== "") {
				const floorStr = String(floor).toLowerCase();
				if (floorStr.match(/п|а|р|т|е|р/gi)) {
					this.floor_options = [0];
				} else {
					this.floor_options = this.floors.filter((val) =>
						val.toString().includes(String(floor)),
					);
				}
			}
			this.scheduleScrollHeightRecalc();
		}
	}

	async save() {
		if (this.editOrNewForm.invalid) {
			this.editOrNewForm.markAllAsTouched();
			this.helperFunctions.focusOnInvalidFormControl(this.editOrNewForm);
			return false;
		}

		await this.trimEditOrNewForm();

		if (this.isNewEntity) {
			this.formSaved.emit({ form: this.editOrNewForm });
		} else {
			const editOrNewForm_onlyUpdatedValues =
				await this.updatedValueCheck();

			if (editOrNewForm_onlyUpdatedValues) {
				this.formSaved.emit({
					form: this.editOrNewForm,
					updatedValues: editOrNewForm_onlyUpdatedValues,
				});
			} else {
				return false;
			}
		}
		return true;
	}

	cancel() {
		this.formCancelled.emit(true);
	}

	updatedValueCheck() {
		// Make checks if the values in the form are updated or not and others
		const currentData = this.editOrNewData(); // read signal once

		const editOrNewForm_onlyUpdatedValues: EditOrNew = {
			...this.editOrNewForm.getRawValue(),
		};

		for (const key of Object.keys(
			editOrNewForm_onlyUpdatedValues,
		) as (keyof EditOrNew)[]) {
			const valueFromForm = editOrNewForm_onlyUpdatedValues[key];
			const valueFromCompany = currentData[key];

			if (valueFromForm === valueFromCompany) {
				delete (editOrNewForm_onlyUpdatedValues as any)[key];
			}
		}

		if (Object.keys(editOrNewForm_onlyUpdatedValues).length === 0) {
			this.notificationService.warn("Няма направени промени");
			return false;
		}

		return editOrNewForm_onlyUpdatedValues;
	}

	trimEditOrNewForm() {
		// Trim spaces and other operations like convert to Number
		//#region Basic
		if (this.editOrNewForm.get("street")?.value) {
			this.editOrNewForm
				.get("street")
				?.setValue(
					(this.editOrNewForm.get("street")?.value as string).trim(),
				);
		}
		if (this.editOrNewForm.get("streetNumber")?.value) {
			this.editOrNewForm
				.get("streetNumber")
				?.setValue(
					Number(this.editOrNewForm.get("streetNumber")?.value),
				);
		}
		if (this.editOrNewForm.get("floor")?.value) {
			this.editOrNewForm
				.get("floor")
				?.setValue(Number(this.editOrNewForm.get("floor")?.value));
		}
		if (this.editOrNewForm.get("postCode")?.value) {
			this.editOrNewForm
				.get("postCode")
				?.setValue(Number(this.editOrNewForm.get("postCode")?.value));
		}
		//#endregion

		//#region Address
		if (this.editOrNewComponentType() === "Address") {
			this.editOrNewForm
				.get("fullName")
				?.setValue(
					(
						this.editOrNewForm.get("fullName")?.value as string
					).trim(),
				);
			this.editOrNewForm
				.get("email")
				?.setValue(
					(this.editOrNewForm.get("email")?.value as string).trim(),
				);
		}
		//#endregion

		//#region Company
		if (this.editOrNewComponentType() === "Company") {
			this.editOrNewForm
				.get("name")
				?.setValue(
					(this.editOrNewForm.get("name")?.value as string).trim(),
				);
			this.editOrNewForm
				.get("details")
				?.setValue(
					(this.editOrNewForm.get("details")?.value as string).trim(),
				);
			this.editOrNewForm
				.get("supportEmail")
				?.setValue(
					(
						this.editOrNewForm.get("supportEmail")?.value as string
					).trim(),
				);
		}
		//#endregion

		//#region Profile
		if (this.editOrNewComponentType() === "Profile") {
			this.editOrNewForm
				.get("firstName")
				?.setValue(
					(
						this.editOrNewForm.get("firstName")?.value as string
					).trim(),
				);
			this.editOrNewForm
				.get("lastName")
				?.setValue(
					(
						this.editOrNewForm.get("lastName")?.value as string
					).trim(),
				);
			this.editOrNewForm
				.get("displayName")
				?.setValue(
					(
						this.editOrNewForm.get("displayName")?.value as string
					).trim(),
				);
			this.editOrNewForm
				.get("email")
				?.setValue(
					(this.editOrNewForm.get("email")?.value as string).trim(),
				);
		}
		//#endregion
		return true;
	}

	setScrollHeight() {
		if (this.place_options.length < 4) {
			this.place_scroll_height = this.place_options.length * 50 + "px";
		} else {
			this.place_scroll_height = "200px";
		}

		if (this.district_options.length < 4) {
			this.district_scroll_height =
				this.district_options.length * 50 + "px";
		} else {
			this.district_scroll_height = "200px";
		}

		if (this.municipality_options.length < 4) {
			this.municipality_scroll_height =
				this.municipality_options.length * 50 + "px";
		} else {
			this.municipality_scroll_height = "200px";
		}

		if (this.neighborhood_options.length < 4) {
			this.neighborhood_scroll_height =
				this.neighborhood_options.length * 50 + "px";
		} else {
			this.neighborhood_scroll_height = "200px";
		}

		if (this.postCode_options.length < 4) {
			this.postCode_scroll_height =
				this.postCode_options.length * 50 + "px";
		} else {
			this.postCode_scroll_height = "200px";
		}

		if (this.street_options.length < 4) {
			this.street_scroll_height = this.street_options.length * 50 + "px";
		} else {
			this.street_scroll_height = "200px";
		}

		if (this.floor_options.length < 4) {
			this.floor_scroll_height = this.floor_options.length * 50 + "px";
		} else {
			this.floor_scroll_height = "200px";
		}

		if (this.country_options.length < 4) {
			this.country_scroll_height =
				this.country_options.length * 50 + "px";
		} else {
			this.country_scroll_height = "200px";
		}
	}

	selectedOption() {
		// Placeholder for autocomplete/image option selection side-effects
		return;
	}

	ngOnDestroy() {
		if (
			this.editOrNewForm?.value?.logoUrl &&
			String(this.editOrNewForm.value.logoUrl).startsWith("blob")
		) {
			URL.revokeObjectURL(this.editOrNewForm.value.logoUrl);
		}
		if (
			this.editOrNewForm?.value?.userAttachedPhotoURL &&
			String(this.editOrNewForm.value.userAttachedPhotoURL).startsWith(
				"blob",
			)
		) {
			URL.revokeObjectURL(this.editOrNewForm.value.userAttachedPhotoURL);
		}
		// Subscriptions auto-cleaned via takeUntilDestroyed
	}
}
