import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";

@Component({
	selector: "app-not-existing",
	templateUrl: "./not-existing.component.html",
	changeDetection: ChangeDetectionStrategy.Eager,
	styleUrls: ["./not-existing.component.scss"],
})
export class NotExistingComponent implements OnInit {
	constructor() {}

	ngOnInit(): void {}
}
