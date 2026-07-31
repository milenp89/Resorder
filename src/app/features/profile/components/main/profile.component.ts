import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";
import { RouterOutlet } from "@angular/router";

@Component({
	selector: "app-profile-main",
	templateUrl: "./profile.component.html",
	styleUrls: ["./profile.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterOutlet],
})
export class ProfileMainComponent implements OnInit {
	matCardTitle: string = "Профил";
	// matCardSubTitle: string = 'Профил детайли';

	// tabLoadTimes: Date[] = [];
	constructor() {}

	ngOnInit(): void {}

	// getTimeLoaded(index: number) {
	//   if (!this.tabLoadTimes[index]) {
	//     this.tabLoadTimes[index] = new Date();
	//   }

	//   return this.tabLoadTimes[index];
	// }
}
