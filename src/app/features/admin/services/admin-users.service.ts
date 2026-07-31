import {
	Injectable,
	Injector,
	runInInjectionContext,
	inject,
} from "@angular/core";
import {
	collection,
	getFirestore,
	getCountFromServer,
} from "firebase/firestore";
@Injectable({
	providedIn: "root",
})
export class AdminUsersService {
	private injector = inject(Injector);
	constructor() {}

	async getUsersCount() {
		return runInInjectionContext(this.injector, async () => {
			// Can use it, but with a lot of users, this query might get expensive
			const firestoreDB = getFirestore();
			const collection_users = collection(firestoreDB, "users");
			// const query_users = query(collection_users,where('price', '<', 20.00));
			const snapshot_count = await getCountFromServer(collection_users);
			const count_users = snapshot_count.data().count;
			return count_users;
		});
	}
}
