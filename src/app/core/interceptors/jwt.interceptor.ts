import { Injectable, inject } from "@angular/core"; // ADDED: inject
import {
	HttpRequest,
	HttpHandler,
	HttpEvent,
	HttpInterceptor,
} from "@angular/common/http";
import { Observable } from "rxjs";

import { environment } from "@environments/environment";
import { AuthService } from "../services/auth.service";

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
	// Refactored constructor to use inject()
	authenticationService = inject(AuthService);

	intercept(
		request: HttpRequest<any>,
		next: HttpHandler,
	): Observable<HttpEvent<any>> {
		// --- CRITICAL CHANGE: Access the current user's VALUE from the signal ---
		const currentUser = this.authenticationService.currentUser();

		// Check if currentUser exists and if it has a token.
		// IMPORTANT: This assumes your User model in `src/app/_models/user.ts` has a 'token' property.
		// If not, you need to add `token?: string;` to your User interface and ensure AuthService
		// fetches and sets this token upon login.
		const authToken = currentUser?.token; // Safely access token property on the user object

		// If both currentUser (signal value) and authToken exist, and the request is to your API URL
		const isApiUrl = request.url.startsWith(environment.apiUrl); // Assuming environment.apiUrl is used
		if (currentUser && authToken && isApiUrl) {
			request = request.clone({
				setHeaders: {
					Authorization: `Bearer ${authToken}`, // Use the retrieved token
				},
			});
		}

		return next.handle(request);
	}
}
