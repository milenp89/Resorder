// src/app/_helpers/error-interceptor.fn.ts
import { inject } from "@angular/core";
import {
	HttpInterceptorFn,
	HttpErrorResponse,
	HttpRequest,
	HttpHandlerFn,
} from "@angular/common/http";
import { Router } from "@angular/router";
import { AuthService } from "@core/services/auth.service";
import { NotificationService } from "@core/services/notification.service";
import { catchError } from "rxjs/operators";
import { throwError } from "rxjs";

// Prevent multiple concurrent 401 cascades
let handling401 = false;

export const errorInterceptor: HttpInterceptorFn = (
	req: HttpRequest<unknown>,
	next: HttpHandlerFn,
) => {
	const router = inject(Router);
	const authService = inject(AuthService);
	const notificationService = inject(NotificationService);

	return next(req).pipe(
		catchError((err: unknown) => {
			if (err instanceof HttpErrorResponse) {
				// Network error (status 0)
				if (err.status === 0) {
					notificationService.error(
						"Няма връзка със сървъра. Проверете интернет връзката и опитайте отново.",
					);
				}

				// 401 Unauthorized
				if (err.status === 401) {
					if (!handling401) {
						handling401 = true;

						notificationService.warn(
							"Сесията ви изтече. Моля, впишете се отново.",
						);
						const currentUrl = router.url || "/";

						Promise.resolve()
							.then(() =>
								authService.SignOut().catch(() => void 0),
							)
							.finally(() => {
								const publicRoutes = [
									"/login",
									"/register",
									"/forgot-password",
									"/verify-email-address",
									"/logout",
								];
								const isOnPublic = publicRoutes.some(
									(r) =>
										router.url === r ||
										router.url.startsWith(r + "/"),
								);
								if (!isOnPublic) {
									router.navigate(["/login"], {
										queryParams: { returnUrl: currentUrl },
									});
								}
								handling401 = false;
							});
					}
				}

				// 403 Forbidden
				if (err.status === 403) {
					notificationService.warn(
						"Нямате разрешение да извършите тази операция.",
					);
					if (!router.url.startsWith("/forbidden")) {
						router.navigate(["/forbidden"]);
					}
				}
			}

			// Re-throw so request callers can still handle if needed
			return throwError(() => err);
		}),
	);
};
