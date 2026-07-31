import {
	Component,
	OnInit,
	HostListener,
	Inject,
	ChangeDetectionStrategy,
} from "@angular/core";
import {
	MAT_DIALOG_DATA,
	MatDialogRef,
	MatDialogClose,
} from "@angular/material/dialog";
import { ImageCroppedEvent, ImageCropperComponent } from "ngx-image-cropper";
import { MatIcon } from "@angular/material/icon";
import { MatButton } from "@angular/material/button";

@Component({
	selector: "app-mat-crop-and-save-image-dialog",
	templateUrl: "./mat-crop-and-save-image-dialog.component.html",
	styleUrls: ["./mat-crop-and-save-image-dialog.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [MatIcon, ImageCropperComponent, MatButton, MatDialogClose],
})
export class MatCropAndSaveImageDialogComponent implements OnInit {
	@HostListener("document:keydown", ["$event"]) onKeydownHandler(
		event: KeyboardEvent,
	) {
		const isMatContainerOpened =
			document.getElementsByTagName("mat-dialog-container").length > 0;
		if (isMatContainerOpened) {
			if (event.key === "Escape") {
				this.closeDialog();
			}
			if (event.key === "Enter") {
				this.saveDialog();
			}
		}
	}

	constructor(
		@Inject(MAT_DIALOG_DATA) public data: any,
		public dialogRef: MatDialogRef<MatCropAndSaveImageDialogComponent>, // private sanitizer: DomSanitizer,
	) {}
	croppedImage: Blob | null | undefined = null;

	imageCropped(event: ImageCroppedEvent) {
		// this.croppedImage = this.sanitizer.bypassSecurityTrustUrl(
		// 	event.objectUrl,
		// );
		this.croppedImage = event.blob;
	}

	imageLoaded() {
		// display cropper tool
	}

	cropperReady() {
		// init cropper
	}

	loadImageFailed() {
		// error msg
	}

	ngOnInit() {}

	closeDialog() {
		this.dialogRef.close(false);
	}

	saveDialog() {
		this.dialogRef.close(this.croppedImage);
	}
}
