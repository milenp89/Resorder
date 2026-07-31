// src/app/core/services/platform.service.ts
import { isPlatformBrowser } from "@angular/common";
import { Inject, Injectable, PLATFORM_ID } from "@angular/core";
import { Router } from "@angular/router";

@Injectable({
	providedIn: "root",
})
export class PlatformService {
	private isBrowser: boolean;

	constructor(
		@Inject(PLATFORM_ID) platformId: object,
		private router: Router,
	) {
		this.isBrowser = isPlatformBrowser(platformId);
	}

	/**
	 * Checks if the current route is within the /admin/ path.
	 * This is safe for both browser and server-side rendering environments.
	 * @returns {boolean}
	 */
	isAdminEndpoint(): boolean {
		if (this.isBrowser) {
			// In the browser, we can reliably check the router's URL.
			return this.router.url.startsWith("/admin/");
		}
		// On the server, you might need a different logic depending on the request context.
		// For now, we assume non-admin context on the server.
		return false;
	}
}
