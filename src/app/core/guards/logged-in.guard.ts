// src/app/_helpers/logged-in.guard.ts
import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth.service";

export const loggedInGuard: CanActivateFn = () => {
	const authService = inject(AuthService);
	const router = inject(Router);

	if (authService.isLoggedIn()) {
		// If user is already logged in, redirect them away from the login page
		router.navigate(["home"]); // Or '/profile', or any default page
		return false;
	}

	// If user is not logged in, allow access to the login page
	return true;
};
