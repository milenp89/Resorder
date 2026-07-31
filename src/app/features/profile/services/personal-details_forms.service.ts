import { Injectable } from "@angular/core";
import {
	Form,
	FormBuilder,
	FormGroup,
	Validators,
	FormControl,
} from "@angular/forms";
import { Country, UserForm } from "@shared/models/index.models";
import { ProfileValidatorMessages } from "@shared/models/index.models";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { mustMatchValidator } from "@shared/validators/must-match.validator";
import placesJson from "@assets/places.json";
import countriesJson from "@assets/countries.json";

import { Place } from "@shared/models/index.models";

@Injectable({
	providedIn: "root",
})
export class ProfilePersonalDetailsFormsService {
	constructor(
		private formBuilder: FormBuilder,
		private helperFunctions: HelperFunctionsService,
	) {}

	private readonly allPlaces: Place[] = placesJson;
	private readonly allPlaceNames: string[] = this.allPlaces.map(p => p.placeDistrictMunicipality);
	private readonly allCountries: Country[] = countriesJson;
	private readonly allCountryNames: string[] = this.allCountries.map(c => c.nationality_long_bg);


	async getProfileFormAndValidationMessages(
		profileFormData: UserForm = {
			displayName: null,
			firstName: null,
			lastName: null,
			gender: null,
			email: null,
			phoneNumber: null,
			country: "",
			place: null,
			district: null,
			municipality: null,
			neighborhood: null,
			userAttachedPhotoURL: null,
			useUserAttachedPhoto: false,
			role: "",
			postCode: null,
			placeDistrictMunicipality: null,
			street: null,
			streetNumber: null,
		},
	) {
		let userFirstName = null;
		let userLastName = null;
		let displayName = null;

		if (profileFormData!.displayName) {
			let userRestOfTheName;
			[userFirstName, ...userRestOfTheName] =
				profileFormData!.displayName!.split(" "); // Fallback here if no firstName already added in the DB
			userLastName = userRestOfTheName.join(" "); // Fallback here if no lastName already added in the DB
			displayName = profileFormData.firstName
				? profileFormData.displayName
				: null; // To be removed when signing in for the First Time
		}

		const profileForm: FormGroup = this.formBuilder.group({
			displayName: [displayName],
			firstName: [
				profileFormData.firstName || userFirstName,
				Validators.required,
			],
			lastName: [
				profileFormData.lastName || userLastName,
				Validators.required,
			],
			gender: [profileFormData.gender, Validators.required],
			email: [
				profileFormData.email,
				[Validators.required, Validators.email],
			],
			phoneNumber: [profileFormData.phoneNumber, Validators.required],
			country: [profileFormData.country, [mustMatchValidator(this.allCountryNames)]],
			placeDistrictMunicipality: [
				this.helperFunctions.constructPlace(profileFormData),
				[mustMatchValidator(this.allPlaceNames)],
			],
			neighborhood: [profileFormData.neighborhood],
			userAttachedPhotoURL: [profileFormData.userAttachedPhotoURL],
			useUserAttachedPhoto: [
				profileFormData.useUserAttachedPhoto || false,
			],
			role: [profileFormData.role || "user", Validators.required],
		});

		const formValidationMessages: ProfileValidatorMessages =
			await this.getProfileFormValidationMessages();

		return { profileForm, formValidationMessages };
	}

	private getProfileFormValidationMessages(adminEdits: boolean = false) {
		const profileForm_validationMessages: ProfileValidatorMessages = {
			displayName: [
				{
					type: "required",
					message: "Моля въведете име на лицето за контакт",
				},
			],
			email: [
				{
					type: "required",
					message: "Моля въведете имейл адрес",
				},
				{
					type: "email",
					message: "Имейл адресът е неправилен",
				},
			],
			phoneNumber: [
				{
					type: "required",
					message: "Моля въведете телефонен номер",
				},
			],
			country: [
				{
					type: "invalidCountry",
					message: "Моля изберете Държава от списъка",
				},
			],
			placeDistrictMunicipality: [
				{
					type: "invalidPlaceDistrictMunicipality",
					message: "Моля изберете населено място от списъка",
				},
			],
			neighborhood: [],
			gender: [],
			firstName: [
				{
					type: "required",
					message: "Моля въведете първо име",
				},
			],
			lastName: [
				{
					type: "required",
					message: "Моля въведете фамилно име",
				},
			],
			userAttachedPhotoURL: [],
			role: [
				{
					type: "invalidRole",
					message: "Моля изберете роля от списъка",
				},
				{
					type: "required",
					message: "Моля въведете роля",
				},
			],
			postCode: [],
			district: [],
			municipality: [],
			street: [],
			streetNumber: [],
			floor: [],
		};
		return profileForm_validationMessages;
	}
}
