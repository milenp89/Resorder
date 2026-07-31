export interface Place {
	place: string;
	placeDistrictMunicipality: string;
	district: string;
	municipality: string;
	postCodes: string[];
	latitude: number;
	longitude: number;
}

export interface PlaceShort {
	place: string;
	district: string;
	municipality: string;
}
