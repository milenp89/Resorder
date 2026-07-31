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
import { numericValidator, digitsValidator } from "@shared/validators/custom.validators";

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
	standalone: true,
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
	private readonly allNeighborhoods: Neighborhood[] = neighborhoodsJson;
	private readonly allStreets: Street[] = streetsJson;
	private readonly floors: number[] = Array.from({ length: 46 }, (_, i) => i);

	country_options: Country[] = [];
	district_options: string[] = [];
	municipality_options: string[] = [];
	place_options: Place[] = [];
	neighborhood_options: string[] = [];
	postCode_options: string[] = [];
	street_options: string[] = [];
	floor_options: number[] = [];
    showNeighborhoodField = false;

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
            place: [null], // hidden control
			postCode: [{ value: null, disabled: true }, [digitsValidator(4)]],
			neighborhood: [{ value: null, disabled: true }],
			street: [{ value: null, disabled: true }],
			streetNumber: [{ value: null, disabled: true }, [numericValidator, Validators.maxLength(5), Validators.min(1)]],
			floor: [{ value: null, disabled: true }],
		});
	}

	ngOnInit(): void {
		this.addressForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
			this.onChange(this.addressForm.getRawValue());
			this.onTouched();
		});
	}

	validate(control: AbstractControl): ValidationErrors | null { return this.addressForm.valid ? null : { invalidAddress: true }; }
	
	writeValue(value: any): void {
		if (value && Object.keys(value).length > 0) {
			this.addressForm.patchValue(value, { emitEvent: false });
			queueMicrotask(() => {
				this.initializeFormState(value);
				this.cdr.detectChanges();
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
		getFC('country').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updateCountryAndCascade(val, true));
		getFC('district').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updateDistrictAndCascade(val, true));
		getFC('municipality').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updateMunicipalityAndCascade(val, true));
		getFC('placeDistrictMunicipality').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updatePlaceAndCascade(val, true));
        getFC('postCode').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updatePostCode(val, true));
		getFC('neighborhood').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updateNeighborhoodAndCascade(val, true));
		getFC('street').valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(val => this.updateStreetAndCascade(val, true));
	}

	private initializeFormState(formValue: any): void {
		this.updateCountryAndCascade(formValue.country, false);
		this.scheduleScrollHeightRecalc();
	}

	private scheduleScrollHeightRecalc() {
		queueMicrotask(() => {
			this.setScrollHeight();
			this.viewports?.forEach(vp => vp.checkViewportSize());
			this.cdr.detectChanges();
		});
	}

private updateCountryAndCascade(country: string, resetChildren: boolean) {
		this.country_options = this.allCountries.filter(c => c.nationality_long_bg.toLowerCase().includes((country ?? "").toLowerCase()));
		if (resetChildren) {
			this.addressForm.get('district')?.reset(null, { emitEvent: true });
		} else {
            this.updateDistrictAndCascade(this.addressForm.get('district')?.value, false);
        }
	}

	private updateDistrictAndCascade(district: string, resetChildren: boolean) {
		this.district_options = this.allDistricts.filter(d => d.toLowerCase().includes((district ?? "").toLowerCase()));
		if (resetChildren) {
			this.addressForm.get('municipality')?.reset(null, { emitEvent: true });
		} else {
            this.updateMunicipalityAndCascade(this.addressForm.get('municipality')?.value, false);
        }
	}

	private updateMunicipalityAndCascade(municipality: string, resetChildren: boolean) {
		const districtControl = this.addressForm.get('district')!;
        const sourcePlaces = districtControl.valid && districtControl.value ? this.allPlaces.filter(p => p.district === districtControl.value) : this.allPlaces;
        const options = [...new Set(sourcePlaces.map(p => p.municipality))].filter(m => m.toLowerCase().includes((municipality ?? "").toLowerCase()));
		this.setOptionsAndValidators('municipality', options, 'municipality_options');
        
		if (this.addressForm.get('municipality')?.valid && municipality) {
            const correspondingDistricts = [...new Set(this.allPlaces.filter(p => p.municipality === municipality).map(p => p.district))];
            if (correspondingDistricts.length === 1 && districtControl.value !== correspondingDistricts[0]) {
                districtControl.setValue(correspondingDistricts[0], { emitEvent: false }); // Use false to prevent re-triggering this whole chain
                this.updateDistrictAndCascade(correspondingDistricts[0], false); // Manually continue cascade from here
            }
        }
        
        if (resetChildren) {
			this.addressForm.get('placeDistrictMunicipality')?.reset(null, { emitEvent: true });
        } else {
            this.updatePlaceAndCascade(this.addressForm.get('placeDistrictMunicipality')?.value, false);
        }
	}

	private updatePlaceAndCascade(pdm: string | null, resetChildren: boolean) {
    const control = this.addressForm.get("placeDistrictMunicipality")!;
    if (control.disabled) return;

    // This first part, which sets up the options list and validator, is correct and remains.
    const districtControl = this.addressForm.get('district')!;
    const municipalityControl = this.addressForm.get('municipality')!;
    let sourcePlaces = this.allPlaces;
    if (districtControl.valid && districtControl.value) sourcePlaces = sourcePlaces.filter(p => p.district === districtControl.value);
    if (municipalityControl.valid && municipalityControl.value) sourcePlaces = sourcePlaces.filter(p => p.municipality === municipalityControl.value);
    const options = sourcePlaces.filter(p => p.placeDistrictMunicipality.toLowerCase().includes((pdm ?? "").toLowerCase()));
    this.setOptionsAndValidators('placeDistrictMunicipality', options, 'place_options', true, 'placeDistrictMunicipality');

    // --- FIX IS HERE: Rewritten if/else logic ---
    const selected = pdm ? this.allPlaces.find(val => val.placeDistrictMunicipality === pdm) : undefined;
    if (selected) {
        // This block runs ONLY when a VALID place is selected.
        const selected = this.allPlaces.find(val => val.placeDistrictMunicipality === pdm)!;
        
        // Auto-fill parents if needed
        if (districtControl.value !== selected.district) districtControl.setValue(selected.district, { emitEvent: false });
        if (municipalityControl.value !== selected.municipality) municipalityControl.setValue(selected.municipality, { emitEvent: false });
        this.addressForm.get('place')?.setValue(selected.place, { emitEvent: false });

        // Set up the context for children
        const placeNoTitle = selected.place.replace(/^(гр\.|с\.)\s*/, "");
        this.neighborhood_basedOn_place = this.allNeighborhoods.filter(val => val.place === placeNoTitle);
        this.street_basedOn_place = this.allStreets.filter(val => val.place === placeNoTitle);
        this.showNeighborhoodField = this.neighborhood_basedOn_place.length > 0;
        
        // Enable child controls
        ['neighborhood', 'street', 'streetNumber', 'floor', 'postCode'].forEach(name => this.addressForm.get(name)?.enable({ emitEvent: false }));

        if (resetChildren) {
            // If it's a user action, reset all children and let them re-calculate their state
            ['neighborhood', 'street', 'postCode'].forEach(name => this.addressForm.get(name)?.reset(null, { emitEvent: true }));
        } else {
            // On initial load, just update children without resetting
            this.updateNeighborhoodAndCascade(this.addressForm.get('neighborhood')?.value, false);
            this.updatePostCode(this.addressForm.get('postCode')?.value, false);
            this.updateStreetAndCascade(this.addressForm.get('street')?.value, false);
        }
    } else {
        // This block runs if the control is INVALID (e.g., "asdf") OR if it's cleared.
        this.showNeighborhoodField = false;
        this.neighborhood_basedOn_place = [];
        this.street_basedOn_place = [];

        // Disable all child controls
        ['neighborhood', 'street', 'streetNumber', 'floor', 'postCode'].forEach(name => {
            const childControl = this.addressForm.get(name);
            childControl?.disable({ emitEvent: false });
            // Only reset if it was a user action
            if (resetChildren) {
                childControl?.reset(null, { emitEvent: false });
            }
        });
    }

    this.scheduleScrollHeightRecalc();
}




	private updatePostCode(postcode: string | null, resetChildren: boolean) {
		const sourcePostCodes = [...new Set(this.neighborhood_basedOn_place.flatMap(n => n.postCodes))];
        this.postCode_options = sourcePostCodes.filter(pc => pc.includes(postcode ?? ''));



        const control = this.addressForm.get('postCode')!;
        if (control.disabled) return;

		this.setOptionsAndValidators('postCode', this.postCode_options, 'postCode_options');
        if(resetChildren) control.updateValueAndValidity({emitEvent: false});

        if (control.valid && postcode) {
            const validNeighborhoods = this.neighborhood_basedOn_place.filter(n => n.postCodes.includes(postcode)).map(n => n.neighborhood);
            this.addressForm.get('neighborhood')?.setValidators([mustMatchValidator(validNeighborhoods)]);
        } else {
             this.addressForm.get('neighborhood')?.setValidators([mustMatchValidator(this.neighborhood_basedOn_place.map(n => n.neighborhood))]);
        }
        if (resetChildren) this.addressForm.get('neighborhood')?.updateValueAndValidity({ emitEvent: false });
		this.scheduleScrollHeightRecalc();
    }


	private updateNeighborhoodAndCascade(neighborhood: string | null, resetChildren: boolean) {
		const control = this.addressForm.get("neighborhood")!;
		if (control.disabled) { this.neighborhood_options = []; return; }
        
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
        if (resetChildren) {
            if (!this.postCode_options.includes(postCodeControl.value)) postCodeControl.reset(null, { emitEvent: false });
            postCodeControl.updateValueAndValidity({ emitEvent: false });
        }
		this.scheduleScrollHeightRecalc();
	}



	private updateStreetAndCascade(street: string | null, resetChildren: boolean) {
		const control = this.addressForm.get("street")!;
		if (control.disabled) { this.street_options = []; return; }

		const validOptions = this.street_basedOn_place.map(val => val.street);
		this.setOptionsAndValidators('street', validOptions, 'street_options');
		this.street_options = validOptions.filter(val => val.toLowerCase().includes((street ?? "").toLowerCase()));
    
    const streetNumControl = this.addressForm.get("streetNumber")!;
    if (control.valid) {
        streetNumControl.enable({ emitEvent: false });
    } else if (resetChildren) {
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
		if (validationList.length > 0) {
			control.setValidators([Validators.required, mustMatchValidator(validationList)]);
		} else {
			if (controlName === 'postCode') { // Postcode can be valid even if no options are available (e.g., manual entry)
				control.setValidators([digitsValidator(4)]);
			}
			control.setValidators([Validators.required]);

		}
		control.updateValueAndValidity({ emitEvent: false });
	}
		

    trackByIndex(index: number): number { return index; }
    trackByPlace(index: number, item: Place): string { return item.placeDistrictMunicipality; }
    trackByCountry(index: number, item: Country): string { return item.iso_alpha2; }
}
