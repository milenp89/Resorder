import { Injectable, Signal, signal, WritableSignal } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

import {entityNameValidator, numericValidator }  from "@shared/validators/custom.validators";

import {
	Address,
	AddressValidatorMessages,
	CompanyForm,
	CompanyValidatorMessages,
	EditOrNew,
	EditOrNewValidatorMessages,
	ProfileValidatorMessages,
	Restaurant,
	RestaurantForm,
	RestaurantValidatorMessages,
	UserForm,
} from "@shared/models/index.models";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import validationMessages_profile_Json from "./assets/validationMessages_profile.json";
import validationMessages_address_Json from "./assets/validationMessages_address.json";
import validationMessages_restaurant_Json from "./assets/validationMessages_restaurant.json";
import validationMessages_company_Json from "./assets/validationMessages_company.json";
import validationMessages_basic_Json from "./assets/validationMessages_basic.json";

@Injectable({
	providedIn: "root",
})
export class EditOrNewFormService {
	constructor(
		private formBuilder: FormBuilder,
		private helperFunctions: HelperFunctionsService,
	) {}
	// userId: string = localStorage.getItem("user")
	// 	? JSON.parse(localStorage.getItem("user")!).uid
	// 	: null;
	// ^ This was commented out in the original and is not used in the provided snippet.

	maxFloorNumber: number = 45;
	floors: number[] = Array(this.maxFloorNumber)
		.fill(1)
		.map((e, i) => i); //Array(45).fill(1).map((e,i)=>i+1)

	async getEditOrNewForm(
		editOrNewFormData: EditOrNew = new EditOrNew(),
		componentType: String,
	) {
		let editOrNewFormObject =
			await this.getEditOrNewForm_basic(editOrNewFormData);

		const formValidationMessages: WritableSignal<EditOrNewValidatorMessages> =
			signal(validationMessages_basic_Json as EditOrNewValidatorMessages);

		if (componentType === "Company") {
			editOrNewFormObject = {
				...editOrNewFormObject,
				...(await this.getEditOrNewForm_company(
					editOrNewFormData as CompanyForm,
				)),
			};

			const formValidationMessages_Company: Signal<CompanyValidatorMessages> =
				signal(
					validationMessages_company_Json as CompanyValidatorMessages,
				);

			formValidationMessages.update((currentMessages) => ({
				...currentMessages,
				...formValidationMessages_Company(),
			}));
		} else if (componentType === "Restaurant") {
			editOrNewFormObject = {
				...editOrNewFormObject,
				...(await this.getEditOrNewForm_restaurant(
					editOrNewFormData as Restaurant,
				)),
			};

			const formValidationMessages_Restaurant: Signal<RestaurantValidatorMessages> =
				signal(
					validationMessages_restaurant_Json as RestaurantValidatorMessages,
				);

			formValidationMessages.update((currentMessages) => ({
				...currentMessages,
				...formValidationMessages_Restaurant(),
			}));
		} else if (componentType == "Address") {
			editOrNewFormObject = {
				...editOrNewFormObject,
				...(await this.getEditOrNewForm_address(
					editOrNewFormData as Address,
				)),
			};

			const formValidationMessages_Address: Signal<AddressValidatorMessages> =
				signal(
					validationMessages_address_Json as AddressValidatorMessages,
				);

			formValidationMessages.update((currentMessages) => ({
				...currentMessages,
				...formValidationMessages_Address(),
			}));
		} else if (componentType == "Profile") {
			editOrNewFormObject = {
				...editOrNewFormObject,
				...(await this.getEditOrNewForm_profile(
					editOrNewFormData as UserForm,
				)),
			};

			const formValidationMessages_Profile: Signal<ProfileValidatorMessages> =
				signal(
					validationMessages_profile_Json as ProfileValidatorMessages,
				);

			formValidationMessages.update((currentMessages) => ({
				...currentMessages,
				...formValidationMessages_Profile(),
			}));
		}
		const editOrNewForm: FormGroup =
			this.formBuilder.group(editOrNewFormObject);
		return {
			editOrNewForm,
			formValidationMessages: formValidationMessages(),
		};
	}

	private async getEditOrNewForm_basic(
		editOrNewFormData: EditOrNew = new EditOrNew(),
	) {
		const placeDistrictMunicipality =
			this.helperFunctions.constructPlace(editOrNewFormData);

		return {
			country: [
				editOrNewFormData.country || null,
			],
			placeDistrictMunicipality: [
				placeDistrictMunicipality || null,
			],
			place: [editOrNewFormData.place],
			neighborhood: [editOrNewFormData.neighborhood || null],
			district: [
				editOrNewFormData.district,
			],
			municipality: [
				editOrNewFormData.municipality || null,
			],
			postCode: [
				editOrNewFormData.postCode || null,
				[Validators.min(1000), Validators.max(9999), numericValidator],
			],
			street: [editOrNewFormData.street || null],
			streetNumber: [
				editOrNewFormData.streetNumber || null,
				[numericValidator],
			],
			floor: [
				editOrNewFormData.floor,
				[
					Validators.min(0),
					Validators.max(this.maxFloorNumber),
					numericValidator,
				],
			],
		};
	}

	private async getEditOrNewForm_company(
		editOrNewFormData: CompanyForm = new CompanyForm(),
	) {
		return {
			name: [
				editOrNewFormData.name || null,
				[
					Validators.required,
					Validators.minLength(5),
					Validators.maxLength(50),
					entityNameValidator,
				],
			],
			EIK: [
				editOrNewFormData.EIK || null,
				[
					Validators.minLength(9),
					Validators.maxLength(9),
					numericValidator,
				],
			],
			details: [
				editOrNewFormData.details || null,
				[
					Validators.required,
					Validators.minLength(10),
					Validators.maxLength(255),
				],
			],
			ownerEmail: [
				editOrNewFormData.ownerEmail || null,
				[Validators.required, Validators.email],
			],
			supportEmail: [
				editOrNewFormData.supportEmail || null,
				[Validators.required, Validators.email],
			],
			logoUrl: [editOrNewFormData.logoUrl || null],
		};
	}

	private async getEditOrNewForm_restaurant(
		editOrNewFormData: RestaurantForm = new RestaurantForm(),
	) {
		return {
			name: [
				editOrNewFormData.name || null,
				[
					Validators.required,
					Validators.minLength(5),
					Validators.maxLength(50),
					entityNameValidator,
				],
			],
			parentCompanyName: [
				editOrNewFormData.parentCompanyName || null,
				[
					Validators.required,
					// Validators.minLength(5),
					// Validators.maxLength(50),
				],
			],
			details: [
				editOrNewFormData.details || null,
				[
					Validators.required,
					Validators.minLength(10),
					Validators.maxLength(255),
				],
			],
			ownerEmail: [
				editOrNewFormData.ownerEmail || null,
				[Validators.required, Validators.email],
			],
			supportEmail: [
				editOrNewFormData.supportEmail || null,
				[Validators.required, Validators.email],
			],
			logoUrl: [editOrNewFormData.logoUrl || null],
		};
	}

	private async getEditOrNewForm_address(
		editOrNewFormData: Address = new Address(),
	) {
		return {
			fullName: [editOrNewFormData.fullName, Validators.required],
			email: [
				editOrNewFormData.email,
				[Validators.required, Validators.email],
			],
			phoneNumber: [editOrNewFormData.phoneNumber, Validators.required],
		};
	}

	private async getEditOrNewForm_profile(
		editOrNewFormData: UserForm = new UserForm(),
	) {
		let userFirstName = null;
		let userLastName = null;
		let displayName = null;

		if (editOrNewFormData!.displayName) {
			let userRestOfTheName;
			[userFirstName, ...userRestOfTheName] =
				editOrNewFormData!.displayName!.split(" "); // Fallback here if no firstName already added in the DB
			userLastName = userRestOfTheName.join(" "); // Fallback here if no lastName already added in the DB
			displayName = editOrNewFormData.firstName
				? editOrNewFormData.displayName
				: null; // To be removed when signing in for the First Time
		}
		return {
			displayName: [editOrNewFormData.displayName],
			firstName: [
				editOrNewFormData.firstName || userFirstName,
				Validators.required,
			],
			lastName: [
				editOrNewFormData.lastName || userLastName,
				Validators.required,
			],
			gender: [editOrNewFormData.gender, Validators.required],
			email: [
				editOrNewFormData.email,
				[Validators.required, Validators.email],
			],
			phoneNumber: [editOrNewFormData.phoneNumber, Validators.required],
			userAttachedPhotoURL: [editOrNewFormData.userAttachedPhotoURL],
			useUserAttachedPhoto: [
				editOrNewFormData.useUserAttachedPhoto || false,
			],
			role: [editOrNewFormData.role || "user", Validators.required],
		};
	}

	getFloorsOptions() {
		return this.floors;
	}
}
