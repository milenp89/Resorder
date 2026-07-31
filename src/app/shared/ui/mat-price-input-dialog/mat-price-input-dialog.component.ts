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
	price: number;
	name: string;
}

@Component({
	selector: "app-mat-price-input-dialog",
	templateUrl: "./mat-price-input-dialog.component.html",
	styleUrls: ["./mat-price-input-dialog.component.scss"],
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
export class MatPriceInputDialogComponent {
	constructor(
		@Inject(MAT_DIALOG_DATA) public data: NumberInputObject,
		public dialogRef: MatDialogRef<MatPriceInputDialogComponent>,
	) {
		// Sync validation message with control changes and ensure teardown on destroy
		merge(this.price.statusChanges, this.price.valueChanges)
			.pipe(takeUntilDestroyed())
			.subscribe(() => this.updateErrorMessage());

		// Prefill from dialog data without emitting change
		this.price.setValue(this.data?.price ?? null, { emitEvent: false });
	}

	// Decimal number with up to 2 fractional digits
	price = new FormControl<number | null>(null, {
		validators: [
			Validators.required,
			Validators.pattern(/^\d+(.\d{1,2})?$/),
		],
		nonNullable: false,
	});

	errorMessage = "";

	closeDialog() {
		this.dialogRef.close(null);
	}

	saveDialog() {
		this.dialogRef.close(this.price.value);
	}

	updateErrorMessage() {
		if (this.price.hasError("required")) {
			this.errorMessage = "Въведи новата цена";
		} else if (this.price.hasError("pattern")) {
			this.errorMessage =
				"Не е въведено правилна сума, пример: 1, 9.2 или 9.25";
		} else {
			this.errorMessage = "";
		}
	}
}
