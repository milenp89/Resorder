// src/app/_services/global-error-handler.service.ts
import { Injectable, ErrorHandler, isDevMode } from "@angular/core";

/**
 * Global error handler that:
 * - Silences Angular Router's expected NavigationCancelingError when guards return a UrlTree
 *   (e.g., redirecting unauthenticated users to /login with returnUrl)
 * - Logs all other errors with useful context
 *
 * NOTE: In some cases Angular/Zone wraps the error as { rejection: <Error> }.
 * This handler inspects both the top-level error and a possible 'rejection'.
 */
@Injectable({ providedIn: "root" })
export class GlobalErrorHandler implements ErrorHandler {
	handleError(error: unknown): void {
		// Unwrap possible Zone/Promise rejection wrapper
		const raw: any = error as any;
		const unwrapped: any = raw?.rejection ?? raw;

		// Detect Angular Router navigation cancel errors (expected during guard redirects)
		const message = String(unwrapped?.message || raw?.message || "");
		const isNavigationCanceling =
			!!unwrapped?.ngNavigationCanceling ||
			message.includes("NavigationCancelingError") ||
			message.includes("Redirecting to");

		if (isNavigationCanceling) {
			// Do not log normal router cancel/redirect flows as errors
			return;
		}

		// Normalize error for logging
		const normalized =
			unwrapped instanceof Error
				? unwrapped
				: error instanceof Error
					? error
					: new Error(
							typeof error === "string"
								? error
								: JSON.stringify(error),
						);

		// Log complete details for debugging (do not swallow real errors)
		console.error(normalized);
		console.error("Global Error Handler - Message:", normalized.message);
		console.error("Global Error Handler - Name:", normalized.name);
		console.error("Global Error Handler - Stack:", normalized.stack);

		if (isDevMode()) {
			// Place any dev-only diagnostics here if needed
		}
	}
}
