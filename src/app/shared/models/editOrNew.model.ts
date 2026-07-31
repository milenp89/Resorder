import { AbstractControl, FormGroup } from "@angular/forms";
import { ItemForm } from "./item.model";

export class EditOrNew {
	country!: string;
	postCode!: number | null;
	placeDistrictMunicipality!: string | null;
	place?: string | null;
	district!: string | null;
	municipality!: string | null;
	neighborhood?: string | null;
	street!: string | null;
	streetNumber!: number | null;
	floor?: number | null;
	addressDetails?: string | null;
	logoUrl?: string | null;
	userAttachedPhotoURL?: string | null;
	providerPhotoURL?: string | null;
}

export class EditOrNewUsers {
	email!: string;
	role!: string;
}

export class EditOrNew_formControl {
	country!: AbstractControl;
	postCode!: AbstractControl;
	placeDistrictMunicipality!: AbstractControl;
	district!: AbstractControl;
	municipality!: AbstractControl;
	neighborhood?: AbstractControl;
	street!: AbstractControl;
	streetNumber!: AbstractControl;
	floor?: AbstractControl;
	addressDetails?: AbstractControl;
}

export interface FormControlValues {
	[key: string]: ForControlValue;
}

export interface EditOrNewEmitEvent {
	form: FormGroup;
	updatedValues?: EditOrNew | EditOrNewUsers | ItemForm;
}

interface ForControlValue {
	label: string;
	placeholder: string;
	title: string;
	type?: string;
}
