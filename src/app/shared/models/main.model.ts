import { Timestamp, FieldValue } from "firebase/firestore";

export interface Columns {
	field: string;
	header?: string;
	sort?: boolean;
	filter?: boolean;
	hidden?: boolean;
}

export interface ValueAndText {
	value?: string | boolean;
	text?: string;
}

export interface KeyAndValue {
	key?: string;
	value?: string;
}

export interface ResponseObject {
	message?: string;
	errorMessage?: string;
}

export interface Roles {
	viewer: string[] | FieldValue;
	admin?: string[] | FieldValue;
	operator?: string[] | FieldValue;
	waiter?: string[] | FieldValue;
}

export interface MyTimestamp extends Partial<FieldValue>, Partial<Timestamp> {
	isEqual: (other: any) => boolean;
	valueOf: () => any;
}

export interface DocumentUID_and_Ref {
	ownerUID?: string;
	ownerRef?: any;
}
