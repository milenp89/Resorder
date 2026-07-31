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
	selector: "app-mat-inform-dialog",
	templateUrl: "./mat-inform-dialog.component.html",
	styleUrls: ["./mat-inform-dialog.component.css"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [MatIcon, MatButton, MatDialogClose],
})
export class MatInformDialogComponent implements OnInit {
	constructor(
		@Inject(MAT_DIALOG_DATA) public data: any,
		public dialogRef: MatDialogRef<MatInformDialogComponent>,
	) {}

	ngOnInit() {}

	closeDialog() {
		this.dialogRef.close(false);
	}
}
