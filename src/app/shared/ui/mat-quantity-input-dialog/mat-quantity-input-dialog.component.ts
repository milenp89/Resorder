import { Component, ChangeDetectionStrategy, Inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import {
	MAT_DIALOG_DATA,
	MatDialogRef,
	MatDialogModule,
} from "@angular/material/dialog";
import { FormControl, Validators, ReactiveFormsModule } from "@angular/forms";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatIconModule } from "@angular/material/icon";
import { MatButtonModule } from "@angular/material/button";
import { merge } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

export interface NumberInputObject {
	adjustQuantity: number;
	currentQuantity: number;
	name: string;
}

@Component({
	selector: "app-mat-quantity-input-dialog",
	templateUrl: "./mat-quantity-input-dialog.component.html",
	styleUrls: ["./mat-quantity-input-dialog.component.scss"],
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatDialogModule,
		MatFormFieldModule,
		MatInputModule,
		MatIconModule,
		MatButtonModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatQuantityInputDialogComponent {
	constructor(
		@Inject(MAT_DIALOG_DATA) public data: NumberInputObject,
		public dialogRef: MatDialogRef<MatQuantityInputDialogComponent>,
	) {
		merge(
			this.adjustQuantity.statusChanges,
			this.adjustQuantity.valueChanges,
		)
			.pipe(takeUntilDestroyed())
			.subscribe(() => this.updateErrorMessage());
	}

	// Whole number (integer), allows negative, disallows 0 and leading zeros-only
	adjustQuantity = new FormControl<number | null>(null, {
		validators: [Validators.required, Validators.pattern(/^-?(?!0+$)\d+$/)],
		nonNullable: false,
	});

	errorMessage = "";

	closeDialog() {
		this.dialogRef.close(null);
	}

	saveDialog() {
		this.dialogRef.close(this.adjustQuantity.value);
	}

	updateErrorMessage() {
		if (this.adjustQuantity.hasError("required")) {
			this.errorMessage =
				"Въведи с колко да се намаляват или увеличат наличностите";
		} else if (this.adjustQuantity.hasError("pattern")) {
			this.errorMessage =
				"Не е въведено правилен брой за намаляване или увеличаване на наличности, пример: 1, 25, 160";
		} else {
			this.errorMessage = "";
		}
	}
}
