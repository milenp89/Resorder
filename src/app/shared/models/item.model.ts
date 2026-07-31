import {
	Timestamp,
	FieldValue,
	DocumentReference,
	DocumentData,
} from "firebase/firestore";

export class ItemForm {
	name: string = "";
	categories: string[] = [];
	ingredients?: string[] = [];
	imageUrl?: string | null = null;
	parentItemId?: string | null = null;
	parentItemRef?: DocumentReference<DocumentData> | null = null;
	useParentItem: boolean = false;
	price?: number;
	quantity?: number;

	constructor() {
		// Initialize properties here if needed
	}
}

export interface Item extends ItemForm {
	createdAt?: MyTimestamp;
	updatedAt?: MyTimestamp;
	doc?: DocumentReference;
}

export class ParentItem extends ItemForm {
	id?: string | null;
	doc?: DocumentReference<DocumentData>;
}

interface MyTimestamp extends Partial<FieldValue>, Partial<Timestamp> {
	isEqual: (other: any) => boolean;
	valueOf: () => any;
}
