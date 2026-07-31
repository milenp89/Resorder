import { Injectable, isDevMode } from "@angular/core";

@Injectable({
	providedIn: "root",
})
export class LoggingService {
	log(message: string, ...optionalParams: any[]): void {
		if (isDevMode()) {
			console.log(message, ...optionalParams);
		}
	}

	warn(message: string, ...optionalParams: any[]): void {
		console.warn(message, ...optionalParams);
	}

	error(message: string, error?: unknown, ...optionalParams: any[]): void {
		console.error(message, error, ...optionalParams);
		// In a production environment, you might send this error to an external logging service
		// e.g., Sentry.captureException(error);
		// e.g., this.analyticsService.logError(message, error);
	}
}
