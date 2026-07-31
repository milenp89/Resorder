export interface EditOrNewValidatorMessages {
	country: ValidatorMessagesItems[];
	placeDistrictMunicipality: ValidatorMessagesItems[];
	postCode: ValidatorMessagesItems[];
	district: ValidatorMessagesItems[];
	municipality: ValidatorMessagesItems[];
	neighborhood: ValidatorMessagesItems[];
	street: ValidatorMessagesItems[];
	streetNumber: ValidatorMessagesItems[];
	floor: ValidatorMessagesItems[];
	addressDetails?: ValidatorMessagesItems[];
}
export interface EditOrNewUsersValidatorMessages {
	email: ValidatorMessagesItems[];
	role: ValidatorMessagesItems[];
}
export interface ProfileValidatorMessages extends EditOrNewValidatorMessages {
	firstName: ValidatorMessagesItems[];
	lastName: ValidatorMessagesItems[];
	displayName: ValidatorMessagesItems[];
	email: ValidatorMessagesItems[];
	phoneNumber: ValidatorMessagesItems[];

	gender: ValidatorMessagesItems[];
	userAttachedPhotoURL: ValidatorMessagesItems[];

	role?: ValidatorMessagesItems[];
}
export interface AddressValidatorMessages extends EditOrNewValidatorMessages {
	fullName: ValidatorMessagesItems[];
	email: ValidatorMessagesItems[];
	phoneNumber: ValidatorMessagesItems[];
}

export interface CompanyValidatorMessages extends EditOrNewValidatorMessages {
	name: ValidatorMessagesItems[];
	EIK: ValidatorMessagesItems[];
	details: ValidatorMessagesItems[];
	supportPhoneNumber: ValidatorMessagesItems[];
	supportEmail: ValidatorMessagesItems[];
	ownerEmail: ValidatorMessagesItems[];
}

export interface RestaurantValidatorMessages extends EditOrNewValidatorMessages {
	name: ValidatorMessagesItems[];
	details: ValidatorMessagesItems[];
	ownerEmail: ValidatorMessagesItems[];
	supportEmail: ValidatorMessagesItems[];

	supportPhoneNumber: ValidatorMessagesItems[];
	parentCompanyName: ValidatorMessagesItems[];
}

export interface ItemValidatorMessages {
	name: ValidatorMessagesItems[];
	categories: ValidatorMessagesItems[];
	ingredients: ValidatorMessagesItems[];
}

interface ValidatorMessagesItems {
	type: string;
	message: string;
}
