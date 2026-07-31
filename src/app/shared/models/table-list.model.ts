import { AngularFirestoreDocument } from "@angular/fire/compat/firestore";

export class EntitiesKeysObject {
	lastRow_doc!: string | null;
	resultsToFetch?: number | null;
}

export class docAndName {
	doc!: AngularFirestoreDocument;
	name!: string;
}

export class docAndNameAndStatus {
	doc!: AngularFirestoreDocument;
	name!: string;
	status!: string;
}
