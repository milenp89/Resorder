// src/app/shared/ui/address-form/address-form.component.ts

import {
	Component,
	OnInit,
	ChangeDetectorRef,
	DestroyRef,
	forwardRef,
	inject,
	ChangeDetectionStrategy,
	QueryList,
	ViewChildren,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import {
	ControlValueAccessor, FormBuilder, FormGroup, NG_VALUE_ACCESSOR,
	ReactiveFormsModule, Validators, Validator, AbstractControl,
	ValidationErrors, NG_VALIDATORS
} from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

// Material Modules & CDK
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatIconModule } from "@angular/material/icon";
import { CdkVirtualScrollViewport, ScrollingModule } from "@angular/cdk/scrolling";

// Custom Validators
import { mustMatchValidator } from "@shared/validators/must-match.validator";
import { numericValidator } from "@shared/validators/custom.validators";

// Models and Data
import { Country, Place, Neighborhood, Street } from "@shared/models/index.models";
import countriesJson from "@assets/countries.json";
import districtsJson from "@assets/districts.json";
import municipalitiesJson from "@assets/municipalities.json";
import placesJson from "@assets/places.json";
import neighborhoodsJson from "@assets/neighborhoods.json";
import streetsJson from "@assets/streets.json";
import { MatButtonModule } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";

@Component({
	selector: "app-address-form",
	imports: [
		CommonModule, ReactiveFormsModule, MatFormFieldModule, MatInputModule,
		MatAutocompleteModule, MatIconModule, ScrollingModule, MatButtonModule, MatCardModule
	],
	templateUrl: "./address-form.component.html",
	styleUrls: ["./address-form.component.scss"],
	providers: [
		{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AddressFormComponent), multi: true },
		{ provide: NG_VALIDATORS, useExisting: forwardRef(() => AddressFormComponent), multi: true },
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressFormComponent implements OnInit, ControlValueAccessor, Validator {
	@ViewChildren(CdkVirtualScrollViewport) viewports!: QueryList<CdkVirtualScrollViewport>;

	private readonly fb = inject(FormBuilder);
	private readonly cdr = inject(ChangeDetectorRef);
	private readonly destroyRef = inject(DestroyRef);

	addressForm: FormGroup;
    
	private readonly allCountries: Country[] = countriesJson;
	private readonly allCountryNames: string[] = this.allCountries.map(c => c.nationality_long_bg);
	private readonly allDistricts: string[] = districtsJson;
	private readonly allMunicipalities: string[] = municipalitiesJson;
	private readonly allPlaces: Place[] = placesJson;
    private readonly allPlaceNames: string[] = this.allPlaces.map(p => p.placeDistrictMunicipality);
	private readonly allNeighborhoods: Neighborhood[] = neighborhoodsJson;
    private readonly allNeighborhoodNames: string[] = this.allNeighborhoods.map(n => n.neighborhood);
	private readonly allStreets: Street[] = streetsJson;
    private readonly allStreetNames: string[] = this.allStreets.map(s => s.street);
	private readonly floors: number[] = Array.from({ length: 46 }, (_, i) => i);

	country_options: Country[] = [];
	district_options: string[] = [];
	municipality_options: string[] = [];
	place_options: Place[] = [];
	neighborhood_options: string[] = [];
	postCode_options: string[] = [];
	street_options: string[] = [];
	floor_options: number[] = [];

	country_scroll_height: string = "200px";
	district_scroll_height: string = "200px";
	municipality_scroll_height: string = "200px";
	place_scroll_height: string = "200px";
	neighborhood_scroll_height: string = "200px";
	postCode_scroll_height: string = "200px";
	street_scroll_height: string = "200px";
	floor_scroll_height: string = "200px";

	onChange: (value: any) => void = () => {};
	onTouched: () => void = () => {};

	private neighborhood_basedOn_place: Neighborhood[] = [];
	private street_basedOn_place: Street[] = [];
	private subscriptionsInitialized = false;
    showNeighborhoodField = false; 

	readonly formControlValues = {
        country: { placeholder: "Държава" },
        district: { placeholder: "Област" },
        municipality: { placeholder: "Община" },
        placeDistrictMunicipality: { placeholder: "Населено място" },
        neighborhood: { placeholder: "Квартал" },
        street: { placeholder: "Улица" },
        streetNumber: { placeholder: "Номер" },
        floor: { placeholder: "Етаж" },
        postCode: { placeholder: "Пощенски код" },
    };

	constructor() {
		this.addressForm = this.fb.group({
			country: ["България", [Validators.required, mustMatchValidator(this.allCountryNames)]],
			district: ["", [Validators.required, mustMatchValidator(this.allDistricts)]],
			municipality: ["", [Validators.required]],
			placeDistrictMunicipality: ["", [Validators.required]],
			postCode: [{ value: null, disabled: true }, [numericValidator, Validators.pattern(/^\d{4}$/)]],
			neighborhood: [{ value: null, disabled: true }, [mustMatchValidator(this.allNeighborhoodNames)]],
        street: [{ value: null, disabled: true }], 
			streetNumber: [{ value: null, disabled: true }, [numericValidator, Validators.maxLength(5), Validators.min(1)]],
			floor: [{ value: null, disabled: true }, [mustMatchValidator(this.floors.map(String))]],
		});
	}

	ngOnInit(): void {
		this.addressForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
			this.onChange(this.addressForm.getRawValue());
			this.onTouched();
		});
	}

	validate(control: AbstractControl): ValidationErrors | null { return this.addressForm.valid ? null : { invalidAddress: true }; }
	// writeValue(value: any): void { if (value) { this.addressForm.patchValue(value, { emitEvent: false }); queueMicrotask(() => { this.runAllActions(value, false); this.cdr.detectChanges(); }); } }
	writeValue(value: any): void {
		if (value && Object.keys(value).length > 0) {
			// First, patch the form's internal model.
			this.addressForm.patchValue(value, { emitEvent: false });

			// Then, queue the logic that populates all dropdowns and sets initial state.
			queueMicrotask(() => {
				this.initializeFormStateFromValue(value);
				this.cdr.detectChanges();

				// --- CRITICAL FIX ---
				// Set up the interactive subscriptions ONLY AFTER the first data has been written.
				if (!this.subscriptionsInitialized) {
					this.setupValueChangeSubscriptions();
					this.subscriptionsInitialized = true;
				}
			});
		}
	}
	registerOnChange(fn: any): void { this.onChange = fn; }
	registerOnTouched(fn: any): void { this.onTouched = fn; }
	setDisabledState?(isDisabled: boolean): void { isDisabled ? this.addressForm.disable() : this.addressForm.enable(); this.cdr.detectChanges(); }

	private setupValueChangeSubscriptions(): void {
		const getFC = (name: string) => this.addressForm.get(name)!;
		getFC('country').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.countryValueChange_actions(val));
		getFC('district').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.districtValueChange_actions(val));
		getFC('municipality').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.municipalityValueChange_actions(val));
		getFC('placeDistrictMunicipality').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.placeDistrictMunicipalityValueChange_actions(val));
        getFC('postCode').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.postCodeValueChange_actions(val));
		getFC('neighborhood').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.neighborhoodValueChange_actions(val));
		getFC('street').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.streetValueChange_actions(val));
		getFC('floor').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.floorValueCheck_actions(val));
	}

private initializeFormStateFromValue(formValue: any) {
    // This function is the key to pre-populating the form.
    // It is called by `writeValue` and manually triggers each action handler
    // in sequence to build the form's state from the top down.

    // 1. Set the top-level context (Country)
    this.countryValueChange_actions(formValue.country, false);

    // 2. Set the next level (District), which will calculate municipality options
    this.districtValueChange_actions(formValue.district, false);

    // 3. Set the Municipality, which will calculate place options
    this.municipalityValueChange_actions(formValue.municipality, false);

    // 4. Set the Place, which is the primary context for all children below it
    this.placeDistrictMunicipalityValueChange_actions(formValue.placeDistrictMunicipality, false);

    // 5. Now that 'place' is set, neighborhood_basedOn_place is populated.
    // We can now correctly set the state for Neighborhood and its dependent, PostCode.
    this.neighborhoodValueChange_actions(formValue.neighborhood, false);
    this.postCodeValueChange_actions(formValue.postCode, false);

    // 6. 'place' also populates street_basedOn_place, so we can now set the Street state.
    this.streetValueChange_actions(formValue.street, false);

    // 7. Finally, handle the last field.
    this.floorValueCheck_actions(formValue.floor, false);

    // 8. Schedule a final UI update to make sure everything renders correctly.
    this.scheduleScrollHeightRecalc();
}

	private scheduleScrollHeightRecalc() {
		queueMicrotask(() => {
			this.setScrollHeight();
			this.viewports?.forEach(vp => vp.checkViewportSize());
			this.cdr.detectChanges();
		});
	}

	countryValueChange_actions(country: string, reset = true) {
		this.country_options = this.allCountries.filter(c => c.nationality_long_bg.toLowerCase().includes((country ?? "").toLowerCase()));

		if (this.addressForm.get("country")!.status === "DISABLED") return;
		const isBulgaria = country === "Bulgaria" || country === "България";
        const fields = ['district', 'municipality', 'placeDistrictMunicipality', 'postCode', 'neighborhood', 'street', 'streetNumber', 'floor'];
        fields.forEach(fieldName => {
            const control = this.addressForm.get(fieldName);
            if (isBulgaria) {
                if (control?.disabled) control.enable({ emitEvent: false });
            } else {
                if (control?.enabled) {
                    if (reset) control.reset(null, { emitEvent: false });
                    control.disable({ emitEvent: false });
                }
            }
        });

				if (reset) {
			this.addressForm.get('district')?.reset(null, { emitEvent: true }); // Emit to trigger cascade
		} else {
            this.districtValueChange_actions(this.addressForm.get('district')?.value, false);
        }
		this.scheduleScrollHeightRecalc();
	}

	districtValueChange_actions(district: string, reset = true) {
		const control = this.addressForm.get("district")!;
		if (control.disabled) return;
        
		this.district_options = this.allDistricts.filter(d => d.toLowerCase().includes((district ?? "").toLowerCase()));

		if (reset) {
			this.addressForm.get('municipality')?.reset(null, { emitEvent: true }); // Emit to trigger cascade
		} else {
            this.municipalityValueChange_actions(this.addressForm.get('municipality')?.value, false);
        }
	}

	municipalityValueChange_actions(municipality: string, reset = true) {
		const control = this.addressForm.get("municipality")!;
		if (control.disabled) return;
        
		const districtControl = this.addressForm.get('district')!;
        const sourcePlaces = districtControl.valid && districtControl.value ? this.allPlaces.filter(p => p.district === districtControl.value) : this.allPlaces;
		
        const options = [...new Set(sourcePlaces.map(p => p.municipality))].filter(m => m.toLowerCase().includes((municipality ?? "").toLowerCase()));
		this.setOptionsAndValidators('municipality', options, 'municipality_options');
        
        if (control.valid && municipality) {
            const correspondingDistricts = [...new Set(this.allPlaces.filter(p => p.municipality === municipality).map(p => p.district))];
            if (correspondingDistricts.length === 1 && districtControl.value !== correspondingDistricts[0]) {
				// --- FIX: Set value and then immediately call its action handler ---
            const newDistrict = correspondingDistricts[0];
            districtControl.setValue(newDistrict, { emitEvent: false }); // Set value without firing event
            this.districtValueChange_actions(newDistrict, false); // Manually call action handler to update its options
            // --- End of Fix ---
            }
        }
		
        if (reset) {
			this.addressForm.get('placeDistrictMunicipality')?.reset(null, { emitEvent: true });
        } else {
            this.placeDistrictMunicipalityValueChange_actions(this.addressForm.get('placeDistrictMunicipality')?.value, false);
        }
	}

	placeDistrictMunicipalityValueChange_actions(pdm: string, reset = true) {
		const control = this.addressForm.get("placeDistrictMunicipality")!;
		if (control.disabled) return;

		const districtControl = this.addressForm.get('district')!;
		const municipalityControl = this.addressForm.get('municipality')!;
		
        let sourcePlaces = this.allPlaces;
		if (districtControl.valid && districtControl.value) sourcePlaces = sourcePlaces.filter(p => p.district === districtControl.value);
		if (municipalityControl.valid && municipalityControl.value) sourcePlaces = sourcePlaces.filter(p => p.municipality === municipalityControl.value);
        
		const options = sourcePlaces.filter(p => p.placeDistrictMunicipality.toLowerCase().includes((pdm ?? "").toLowerCase()));
		this.setOptionsAndValidators('placeDistrictMunicipality', options, 'place_options', true, 'placeDistrictMunicipality');

		if (control.valid && pdm) {
			const selected = this.allPlaces.find(val => val.placeDistrictMunicipality === pdm)!;
			if(districtControl.value !== selected.district) districtControl.setValue(selected.district, { emitEvent: true });
            if(municipalityControl.value !== selected.municipality) municipalityControl.setValue(selected.municipality, { emitEvent: true });
            this.addressForm.get('place')?.setValue(selected.place, { emitEvent: false });

			const placeNoTitle = selected.place.replace(/^(гр\.|с\.)\s*/, "");
			this.neighborhood_basedOn_place = this.allNeighborhoods.filter(val => val.place === placeNoTitle);
			this.street_basedOn_place = this.allStreets.filter(val => val.place === placeNoTitle);

			// --- FIX: Dynamic Street Validator Logic and enable/disable ---
			const streetControl = this.addressForm.get('street')!;
			if (this.street_basedOn_place.length > 0) {
				// If we have streets, it must be an autocomplete that matches the list.
				const validStreetNames = this.street_basedOn_place.map(s => s.street);
				streetControl.setValidators([mustMatchValidator(validStreetNames)]);
			} else {
				// If there are NO streets, it becomes a simple required text field.
				streetControl.setValidators([Validators.required]);
			}
			// --- End of Fix ---

			// --- FIX: Logic to show or hide the neighborhood field ---
			const neighborhoodControl = this.addressForm.get('neighborhood')!;
			if (this.neighborhood_basedOn_place.length > 0) {
				this.showNeighborhoodField = true; // Show the field
				neighborhoodControl.enable({ emitEvent: false });
			} else {
				this.showNeighborhoodField = false; // Hide the field
				neighborhoodControl.disable({ emitEvent: false });
			}
			// --- End of Fix ---

            // --- FIX: Directly set options for children ---
            this.neighborhood_options = this.neighborhood_basedOn_place.map(n => n.neighborhood);
            this.street_options = this.street_basedOn_place.map(s => s.street);
            this.postCode_options = [...new Set(this.neighborhood_basedOn_place.flatMap(n => n.postCodes))];

			if (reset) {
                ['neighborhood', 'street', 'postCode'].forEach(name => this.addressForm.get(name)?.reset(null, { emitEvent: false })); // Use false to prevent loops
            }
            // Proactively update validators for children
            // this.neighborhoodValueChange_actions(this.addressForm.get('neighborhood')?.value, false);
            // this.streetValueChange_actions(this.addressForm.get('street')?.value, false);
            // this.postCodeValueChange_actions(this.addressForm.get('postCode')?.value, false);
this.neighborhoodValueChange_actions(null, false);
        this.streetValueChange_actions(null, false);
        this.postCodeValueChange_actions(null, false);


			['neighborhood', 'street', 'streetNumber', 'floor', 'postCode'].forEach(name => this.addressForm.get(name)?.enable({ emitEvent: false }));
		} else if (reset) {
		// --- FIX: Ensure field is hidden when parent is invalid/cleared ---
        this.showNeighborhoodField = false; 
        // --- End of Fix ---
            ['neighborhood', 'street', 'streetNumber', 'floor', 'postCode'].forEach(name => {
                const childControl = this.addressForm.get(name);
                childControl?.reset(null, { emitEvent: false });
                childControl?.disable({ emitEvent: false });
            });
        }
		this.scheduleScrollHeightRecalc();
	}

postCodeValueChange_actions(postcode: string | null, reset = true) {
        const control = this.addressForm.get('postCode')!;
        if (control.disabled) return;

        // **FIX 4**: Always filter options based on search.
        const sourcePostCodes = [...new Set(this.neighborhood_basedOn_place.flatMap(n => n.postCodes))];
        this.postCode_options = sourcePostCodes.filter(pc => pc.includes(postcode ?? ''));

		control.setValidators([Validators.pattern(/^\d{4}$/), mustMatchValidator(this.postCode_options)]);
        if(reset) control.updateValueAndValidity({emitEvent: false});

        if (control.valid && postcode) {
            const validNeighborhoods = this.neighborhood_basedOn_place.filter(n => n.postCodes.includes(postcode)).map(n => n.neighborhood);
            this.addressForm.get('neighborhood')?.setValidators([mustMatchValidator(validNeighborhoods)]);
        } else {
             this.addressForm.get('neighborhood')?.setValidators([mustMatchValidator(this.neighborhood_basedOn_place.map(n => n.neighborhood))]);
        }
        if (reset) this.addressForm.get('neighborhood')?.updateValueAndValidity({ emitEvent: false });
		this.scheduleScrollHeightRecalc();
    }


	neighborhoodValueChange_actions(neighborhood: string | null, reset = true) {
		const control = this.addressForm.get("neighborhood")!;
		if (control.disabled) return;

		const validOptions = this.neighborhood_basedOn_place.map(val => val.neighborhood);
		this.setOptionsAndValidators('neighborhood', validOptions, 'neighborhood_options');
		this.neighborhood_options = validOptions.filter(val => val.toLowerCase().includes((neighborhood ?? "").toLowerCase()));


        const postCodeControl = this.addressForm.get('postCode')!;
		if (control.valid && neighborhood) {
			const validPostcodes = [...new Set(this.neighborhood_basedOn_place.filter(n => n.neighborhood === neighborhood).flatMap(n => n.postCodes).filter(Boolean) as string[])];
			this.postCode_options = validPostcodes;
            postCodeControl.setValidators([Validators.pattern(/^\d{4}$/), mustMatchValidator(validPostcodes)]);
            // If there's only one postcode, auto-select it.
            if(validPostcodes.length === 1 && postCodeControl.value !== validPostcodes[0]) {
                postCodeControl.setValue(validPostcodes[0], { emitEvent: true });
            }
		} else {
            const postCodesForPlace = [...new Set(this.neighborhood_basedOn_place.flatMap(n => n.postCodes).filter(Boolean) as string[])];
            this.postCode_options = postCodesForPlace;
            postCodeControl.setValidators([Validators.pattern(/^\d{4}$/), mustMatchValidator(postCodesForPlace)]);
        }
        if (reset) {
            if (!this.postCode_options.includes(postCodeControl.value)) postCodeControl.reset(null, { emitEvent: false });
            postCodeControl.updateValueAndValidity({ emitEvent: false });
        }
		this.scheduleScrollHeightRecalc();
	}



streetValueChange_actions(street: string | null, reset = true) {
    const control = this.addressForm.get("street")!;
    if (control.disabled) return;
    
    // This function's only job is to filter the options for the UI.
    const validOptions = this.street_basedOn_place.map(val => val.street);
    this.street_options = validOptions.filter(val => val.toLowerCase().includes((street ?? "").toLowerCase()));
    
    const streetNumControl = this.addressForm.get("streetNumber")!;
    if (control.valid) {
        streetNumControl.enable({ emitEvent: false });
    } else if (reset) {
        streetNumControl.reset(null, { emitEvent: false });
        streetNumControl.disable({ emitEvent: false });
    }
    this.scheduleScrollHeightRecalc();
}

	floorValueCheck_actions(floor: string | number, reset = true) {
        if (this.addressForm.get("floor")!.disabled) return;
		this.floor_options = this.floors;
		if (floor !== null && floor !== undefined && floor !== "") {
			const floorStr = String(floor).toLowerCase();
			if (floorStr.match(/п|а|р|т|е|р/gi)) {
				this.floor_options = [0];
			} else {
				this.floor_options = this.floors.filter(val => val.toString().includes(String(floor)));
			}
		}
		this.scheduleScrollHeightRecalc();
	}

	setScrollHeight() {
		const calc = (opts: any[]) => `${Math.min(opts.length, 4) * 50 || 50}px`;
		this.place_scroll_height = calc(this.place_options);
		this.district_scroll_height = calc(this.district_options);
		this.municipality_scroll_height = calc(this.municipality_options);
		this.neighborhood_scroll_height = calc(this.neighborhood_options);
		this.postCode_scroll_height = calc(this.postCode_options);
		this.street_scroll_height = calc(this.street_options);
		this.floor_scroll_height = calc(this.floor_options);
		this.country_scroll_height = calc(this.country_options);
	}

	// --- Centralized Helper for Setting Options and Validators ---
	private setOptionsAndValidators(controlName: string, options: any[], optionsProperty: keyof this, isObjectArray = false, objectDisplayProperty = '') {
		(this[optionsProperty] as any) = options;
		const control = this.addressForm.get(controlName)!;
		
		const validationList = isObjectArray ? options.map(opt => opt[objectDisplayProperty]) : options;
		control.setValidators([Validators.required, mustMatchValidator(validationList)]);
		control.updateValueAndValidity({ emitEvent: false });
	}
		

    trackByIndex(index: number): number { return index; }
    trackByPlace(index: number, item: Place): string { return item.placeDistrictMunicipality; }
    trackByCountry(index: number, item: Country): string { return item.iso_alpha2; }
}
