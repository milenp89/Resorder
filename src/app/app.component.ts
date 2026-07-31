import {
	Component,
	OnInit,
	computed,
	inject,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Router, NavigationEnd, RouterOutlet } from "@angular/router";
import { filter, map, startWith } from "rxjs";
import { toSignal } from "@angular/core/rxjs-interop";

import { AuthService } from "@core/services/auth.service";
import { PreviousRouteService } from "./core/services/previous-url.service";
import { StateService } from "./core/services/state.service";
import { SharedData } from "./shared/models/sharedData.model";
import { SideNavigationMainComponent } from "./layout/side-navigation/side-navigation.component";
import { HeaderNavigationComponent } from "./layout/header-navigation/header-navigation.component";
import { FooterComponent } from "./layout/footer/footer.component";
import { MatCardModule } from "@angular/material/card";
import { MatSidenavModule } from "@angular/material/sidenav"; // Import MatSidenavModule

import { MatIconRegistry } from "@angular/material/icon";
import { DomSanitizer } from "@angular/platform-browser";

@Component({
	selector: "app-root",
	templateUrl: "./app.component.html",
	styleUrls: ["./app.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		SideNavigationMainComponent,
		HeaderNavigationComponent,
		RouterOutlet,
		FooterComponent,
		MatCardModule,
		MatSidenavModule,
	],
})
export class AppComponent implements OnInit {
	private matIconRegistry = inject(MatIconRegistry);
	private domSanitizer = inject(DomSanitizer);
	private previousRouteService = inject(PreviousRouteService);
	private stateService = inject(StateService);
	private router = inject(Router);

	public authService = inject(AuthService);

	// Convert shared data Observable -> signal
	// Ensure stateService.sharedData is an Observable<SharedData | null>
	readonly stateServiceData = toSignal<SharedData | null>(
		this.stateService.sharedData,
		{ initialValue: null },
	);

	// Make a signal from router events that always reflects the current URL
	private readonly currentUrl = toSignal(
		this.router.events.pipe(
			filter((e): e is NavigationEnd => e instanceof NavigationEnd),
			map(() => this.router.url),
			startWith(this.router.url),
		),
		{ initialValue: this.router.url },
	);

	// Compute admin flag from the URL signal
	readonly isAdminEndpoint = computed(() =>
		this.currentUrl().startsWith("/admin/"),
	);

	constructor() {
		this.matIconRegistry.addSvgIcon(
			"google",
			this.domSanitizer.bypassSecurityTrustResourceUrl(
				"assets/icons/google-logo.svg",
			),
		);
	}

	ngOnInit(): void {
		// Start the PreviousUrl service
		this.previousRouteService.getPreviousUrl();
	}
}
