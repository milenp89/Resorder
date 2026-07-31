import { DocumentData } from "firebase/firestore";
import { EditOrNew } from "./editOrNew.model";
import { DocumentUID_and_Ref, MyTimestamp } from "./main.model";
export class UserForm extends EditOrNew {
	email!: string | null;
	phoneNumber!: string | null;
	firstName!: string | null;
	lastName!: string | null;
	displayName!: string | null;
	gender!: string | null;
	userAttachedPhotoURL!: string | null;
	useUserAttachedPhoto!: boolean;
	role!: string;
	uid?: string | null;
	providerPhotoURL?: string | null;
}
export interface User extends UserForm {
	uid: string;
	defaultAddress: string | null;
	status: string | null;
	providerPhotoURL: string | null;
	emailVerified: boolean | boolean;
	createdAt: MyTimestamp;
	updatedAt: MyTimestamp;
	doc?: DocumentData;
	index?: number;
	token?: string;
}

export interface UserApplicationRoles {
	uid?: string | null;
	role: string;
	email: string | null;
	createdAt?: MyTimestamp;
	updatedAt: MyTimestamp;
}

export interface UserCompanyRoles extends UserApplicationRoles {}
export interface UserRestaurantRoles extends UserApplicationRoles {}

export interface UserUIDandDocument {
	documentUpdateData: DocumentUID_and_Ref;
	userData?: User | null;
}
