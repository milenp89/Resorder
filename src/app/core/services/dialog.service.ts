import { Injectable, inject } from "@angular/core";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";

import { MatConfirmDialogComponent } from "../../shared/ui/mat-confirm-dialog/mat-confirm-dialog.component";
import { MatInformDialogComponent } from "@shared/ui/mat-inform-dialog/mat-inform-dialog.component";
import { MatCropAndSaveImageDialogComponent } from "@shared/ui/mat-crop-and-save-image-dialog/mat-crop-and-save-image-dialog.component";
import { MatPriceInputDialogComponent } from "@shared/ui/mat-price-input-dialog/mat-price-input-dialog.component";
import { MatQuantityInputDialogComponent } from "@shared/ui/mat-quantity-input-dialog/mat-quantity-input-dialog.component";

@Injectable({
	providedIn: "root",
})
export class DialogService {
	private dialog = inject(MatDialog);

	openConfirmDialog(
		msg: string,
	): MatDialogRef<MatConfirmDialogComponent, boolean> {
		return this.dialog.open(MatConfirmDialogComponent, {
			width: "390px",
			panelClass: "confirm-dialog-container",
			disableClose: false,
			position: { top: "10px" },
			data: { message: msg },
		});
	}

	openInformDialog(
		msg: string,
	): MatDialogRef<MatInformDialogComponent, unknown> {
		return this.dialog.open(MatInformDialogComponent, {
			width: "390px",
			panelClass: "confirm-dialog-container",
			disableClose: false,
			position: { top: "10px" },
			data: { itemName: msg },
		});
	}

	openPriceInputDialog(
		name: string,
		price: number,
	): MatDialogRef<MatPriceInputDialogComponent, number> {
		return this.dialog.open(MatPriceInputDialogComponent, {
			width: "390px",
			panelClass: "confirm-dialog-container",
			disableClose: false,
			position: { top: "10px" },
			data: { name, price },
		});
	}

	openQuantityInputDialog(
		name: string,
		quantity: number,
	): MatDialogRef<MatQuantityInputDialogComponent, number> {
		return this.dialog.open(MatQuantityInputDialogComponent, {
			width: "600px",
			panelClass: "confirm-dialog-container",
			disableClose: false,
			position: { top: "10px" },
			data: { name, quantity },
		});
	}

	openCropAndSaveImageDialog(data: {
		imageChangeEvent: Event;
		rounded?: boolean;
	}): MatDialogRef<MatCropAndSaveImageDialogComponent, Blob | null> {
		return this.dialog.open(MatCropAndSaveImageDialogComponent, {
			maxWidth: "100vw",
			maxHeight: "100vh",
			height: "100%",
			width: "100%",
			panelClass: "full-screen-modal",
			disableClose: true,
			position: { top: "10px" },
			data,
		});
	}
}
