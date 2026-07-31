import { ChangeDetectionStrategy, Component, OnInit } from "@angular/core";
import { RouterOutlet } from "@angular/router";

@Component({
	selector: "app-profile-addresses-main",
	templateUrl: "./addresses.component.html",
	styleUrls: ["./addresses.component.scss"],
	imports: [
		RouterOutlet,
		// If you have a shared layout component (e.g., <app-page-header>), import it here.
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileAddressesMainComponent implements OnInit {
	ngOnInit(): void {}
}
