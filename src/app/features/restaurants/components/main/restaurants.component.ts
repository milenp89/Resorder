import { Component, ChangeDetectionStrategy } from "@angular/core";
import { RouterOutlet } from "@angular/router";

@Component({
	selector: "app-restaurants-main",
	templateUrl: "./restaurants.component.html",
	styleUrls: ["./restaurants.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [RouterOutlet],
})
export class RestaurantsMainComponent {}
