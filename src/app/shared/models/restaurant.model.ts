import { Timestamp, FieldValue } from "firebase/firestore";
import { EditOrNew } from "./editOrNew.model";
import { Roles } from "./main.model";
export class RestaurantForm extends EditOrNew {
	name!: string;
	details!: string | null;
	parentCompanyName!: string;
	ownerEmail!: string;
	supportEmail!: string;
	supportPhoneNumber!: string;
	logoUrl?: string | null;
}

export interface Restaurant extends RestaurantForm {
	createdAt?: MyTimestamp;
	updatedAt?: MyTimestamp;
	ownerUID?: string;
	ownerUserRef?: string;
	restaurantsRef?: string | null;
	pendingReview: boolean;
	pendingReviewType: string;
	status: string;
	restaurantRef?: any;
	restaurantUID?: any;
	parentCompanyUID?: string;
	parentCompanyRef?: any;
	roles?: Roles;
}

export class RestaurantUsersForm {
	email!: string;
	role!: string;
}

export class RestaurantUsers extends RestaurantUsersForm {
	createdAt?: MyTimestamp;
	updatedAt?: MyTimestamp;
}

interface MyTimestamp extends Partial<FieldValue>, Partial<Timestamp> {
	isEqual: (other: any) => boolean;
	valueOf: () => any;
}
