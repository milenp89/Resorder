// logout.component.ts

import { Component, OnInit, ChangeDetectionStrategy } from "@angular/core";
import { Router } from "@angular/router"; // Keep Router in case you change the service later
import { AuthService } from "@core/services/auth.service";
import { CommonModule } from "@angular/common";

@Component({
	selector: "app-logout",
	template: `<p>Logging you out...</p>`, // Add a simple template
	styles: [``],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CommonModule],
})
export class LogoutComponent implements OnInit {
	constructor(
		private router: Router,
		private authenticationService: AuthService,
	) {}

	// Make ngOnInit async
	async ngOnInit(): Promise<void> {
		await this.logout();
	}

	// Make logout async
	async logout(): Promise<void> {
		try {
			// Await the promise from SignOut()
			await this.authenticationService.SignOut();
			// The redirect will now happen reliably from within the service
			await this.router.navigate(["/login"]);
		} catch (error) {
			console.error("Logout failed:", error);
			// If logout fails, you should probably navigate somewhere safe as a fallback
			this.router.navigate(["/login"]);
		}
	}
}
