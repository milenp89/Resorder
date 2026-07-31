import { Timestamp, FieldValue, DocumentReference } from "firebase/firestore";
import { EditOrNew } from "./editOrNew.model";
import { Roles } from "./main.model";
import { FilterValue } from "./filter.model";

export class CompanyForm extends EditOrNew {
	name!: string;
	EIK!: string | null;
	details!: string | null;
	ownerEmail!: string;
	supportEmail!: string;
	supportPhoneNumber!: string;
	logoUrl?: string | null;
}

export interface Company extends CompanyForm {
	createdAt?: MyTimestamp;
	updatedAt?: MyTimestamp;
	ownerUID?: string;
	ownerUserRef?: DocumentReference | null;
	restaurantsRef?: DocumentReference[] | null;
	pendingReview?: boolean;
	pendingReviewType?: string;
	status: FilterValue;
	companyRef?: DocumentReference;
	companyUID?: string;
	roles?: Roles;
}

export class CompanyUsersForm {
	email!: string;
	role!: string;
}

export class CompanyUsers extends CompanyUsersForm {
	createdAt?: MyTimestamp;
	updatedAt?: MyTimestamp;
}

interface MyTimestamp extends Partial<FieldValue>, Partial<Timestamp> {
	isEqual: (other: any) => boolean;
	valueOf: () => any;
}

export interface CompanyWrite extends Company {
	logoUrl: string | null;
	ownerUID: string;
	ownerRef: DocumentReference;
	createdAt: FieldValue;
	updatedAt: FieldValue;
	roles: {
		viewer: string[];
		admin: string[];
	};
}
