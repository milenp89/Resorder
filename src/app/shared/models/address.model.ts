export class Address {
	fullName!: string | null;
	email!: string | null;
	phoneNumber!: string | null;
	country!: string | null;
	district!: string | null;
	municipality!: string | null;
	place!: string | null;
	postCode!: number | null;
	neighborhood!: string | null;
	street!: string | null;
	streetNumber!: number | null;
	floor!: number | null;
	addressDetails?: string | null;
	placeDistrictMunicipality?: string | null;
	default?: boolean | null;
}

export interface AddressAllDetails extends Address {
	createdAt: string | null;
	updatedAt: string | null;
	default: boolean | null;
	id: string | null;
}
