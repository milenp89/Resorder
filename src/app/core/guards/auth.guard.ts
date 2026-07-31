// src/app/_helpers/auth.guard.ts
import { inject } from "@angular/core";
import {
	CanActivateFn,
	Router,
	ActivatedRouteSnapshot,
	RouterStateSnapshot,
	UrlTree,
} from "@angular/router";
import { AuthService } from "../services/auth.service";
import { NotificationService } from "../services/notification.service";

export const authGuard: CanActivateFn = (
	route: ActivatedRouteSnapshot,
	state: RouterStateSnapshot,
): boolean | UrlTree => {
	const authService = inject(AuthService);
	const router = inject(Router);
	const notificationService = inject(NotificationService);

	const isLoggedIn = authService.isLoggedIn();
	const currentUser = authService.currentUser();
	const targetUrl = state.url;

	// 1. Check if user is logged in
	if (!isLoggedIn) {
		notificationService.warn(
			"Моля впишете се, за да достъпите желания ресурс.",
		);
		return router.createUrlTree(["/login"], {
			queryParams: { returnUrl: targetUrl || "/" },
		});
	}

	// 2. Check if email is verified (only if user exists)
	if (currentUser && !currentUser.emailVerified) {
		notificationService.warn("Моля верифицирайте е-майла си.");
		return router.createUrlTree(["/verify-email-address"]);
	}

	// 3. Check user account status (only if user exists)
	if (currentUser && currentUser.status !== "enabled") {
		notificationService.warn(
			"Акаунта ви е неактивен. Моля свържете се с администратор",
		);
		return router.createUrlTree(["/forbidden"]);
	}

	// 4. Check for role permissions (if defined in route data)
	const allowedRoles = route.data["allowedRoles"] as string[] | undefined;
	if (
		allowedRoles &&
		currentUser &&
		!allowedRoles.includes(currentUser.role)
	) {
		notificationService.warn(
			"Нямате разрешение да достъпите тази страница.",
		);
		return router.createUrlTree(["/forbidden"]);
	}

	// 5. If all checks pass, allow access
	return true;
};
