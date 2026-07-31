import { CommonModule } from "@angular/common";
import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";

@Component({
	selector: "app-admin-restaurants-main",
	templateUrl: "./admin-restaurants-main.component.html",
	styleUrls: ["./admin-restaurants-main.component.scss"],
	imports: [CommonModule, RouterOutlet],
})
export class AdminRestaurantsMainComponent {}
