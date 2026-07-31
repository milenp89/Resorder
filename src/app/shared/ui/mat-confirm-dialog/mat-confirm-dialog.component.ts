import {
	Component,
	OnInit,
	Inject,
	ChangeDetectionStrategy,
} from "@angular/core";
import {
	MAT_DIALOG_DATA,
	MatDialogRef,
	MatDialogClose,
} from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatButton } from "@angular/material/button";

@Component({
	selector: "app-mat-confirm-dialog",
	templateUrl: "./mat-confirm-dialog.component.html",
	styleUrls: ["./mat-confirm-dialog.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [MatIcon, MatButton, MatDialogClose],
})
export class MatConfirmDialogComponent implements OnInit {
	constructor(
		@Inject(MAT_DIALOG_DATA) public data: any,
		public dialogRef: MatDialogRef<MatConfirmDialogComponent>,
	) {}

	ngOnInit() {}

	closeDialog() {
		this.dialogRef.close(false);
	}
}
