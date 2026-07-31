import {
	Injectable,
	inject,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import {
	Storage,
	ref,
	uploadBytes,
	getDownloadURL,
	deleteObject,
} from "@angular/fire/storage";
import { LoggingService } from "./logging.service";

@Injectable({
	providedIn: "root",
})
export class PhotosProcessingService {
	// Functional DI for AngularFire Storage
	private readonly storage: Storage = inject(Storage);
	private readonly injector = inject(Injector);
	private readonly loggingService = inject(LoggingService);

	constructor() {}

	// Upload an image Blob to the given path and return its download URL
	async uploadPicture(
		imageBlob: Blob,
		filePathAndName: string,
	): Promise<string | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const storageRef = ref(this.storage, filePathAndName);

				await uploadBytes(storageRef, imageBlob, {
					contentType: "image/png",
				});

				const url = await runInInjectionContext(this.injector, () =>
					getDownloadURL(storageRef),
				);

				return url;
			} catch (error) {
				this.loggingService.error(
					`The image upload failed for path ${filePathAndName}. Error:`,
					error,
				);
				return null;
			}
		});
	}

	// Delete a picture by storage path; returns true if deleted or already absent
	async deletePicture(filePathAndName: string): Promise<boolean> {
		return runInInjectionContext(this.injector, async () => {
			const storageRef = ref(this.storage, filePathAndName);

			try {
				// If the object doesn't exist, getDownloadURL will throw and we handle it below
				await runInInjectionContext(this.injector, () =>
					getDownloadURL(storageRef),
				);

				await deleteObject(storageRef);
				return true;
			} catch (error: any) {
				// Consider "object-not-found" as successful no-op
				if (error?.code === "storage/object-not-found") {
					return true;
				}

				this.loggingService.error(
					`Deleting picture with path ${filePathAndName} failed with error:`,
					error,
				);
				return false;
			}
		});
	}
}
