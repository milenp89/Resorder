import {
	inject,
	Injectable,
	runInInjectionContext,
	signal,
	Signal,
} from "@angular/core";
import { User, UserUIDandDocument } from "@shared/models/user.model";
import { AuthService } from "./auth.service";

import { Firestore, doc, getDoc } from "@angular/fire/firestore";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { LoggingService } from "./logging.service";

@Injectable({
	providedIn: "root",
})
export class RestaurantAndCompanyService {
	private readonly authService = inject(AuthService);
	private readonly firestore = inject(Firestore);
	private readonly firestoreShared = inject(FirestoreSharedService);
	private readonly loggingService = inject(LoggingService);

	// Avoid Router in service DI to keep injector graph simple; infer admin from location
	private get isAdminEndpoint(): boolean {
		try {
			return typeof window !== "undefined"
				? window.location.pathname.startsWith("/admin/")
				: false;
		} catch {
			return false;
		}
	}

	// Resolve owner documentRef/UID by email with admin-endpoint awareness
	public async getOwnerData(
		entityData: any,
	): Promise<UserUIDandDocument | false> {
		const email = entityData.ownerEmail || entityData.email;

		const currentUser = this.authService.currentUser();
		const userEmail: string | null = currentUser ? currentUser.email : null;
		const uId: string | null = currentUser ? currentUser.uid : null;

		if (!this.isAdminEndpoint && userEmail === email && uId) {
			// Use current signed-in user
			const userDocRef = doc(this.firestore, "users", uId);
			const userSnap = await getDoc(userDocRef).catch((error): any => {
				this.loggingService.error(
					`User Data not gathered for getOwnerData() with email <${email}>. Error received is: `,
					error,
				);
				return null;
			});
			if (userSnap && userSnap.exists()) {
				return {
					documentUpdateData: {
						ownerUID: userSnap.id,
						ownerRef: userDocRef,
					},
					userData: userSnap.data() as User,
				} as UserUIDandDocument;
			}
		} else {
			const result_userData = await this.firestoreShared.getUserByEmail(
				email,
				true,
			);
			if (typeof result_userData !== "boolean") {
				if (result_userData.length !== 1) {
					if (result_userData.length === 0) {
						this.loggingService.error(
							`No data is received for the Owner with email <${email}>`,
						);
					} else {
						this.loggingService.error(
							`More than one results received for the Owner with email <${email}>`,
						);
					}
					return false;
				}

				const userData: User = result_userData[0];
				if (userData && userData.doc) {
					const ownerRef = doc(
						this.firestore,
						"users",
						userData.doc["id"],
					);

					return {
						documentUpdateData: {
							ownerUID: userData.doc["id"],
							ownerRef,
						},
						userData,
					} as UserUIDandDocument;
				}
			}
		}
		return false;
	}
}
