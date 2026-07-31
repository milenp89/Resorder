// src/app/app.config.ts
import { ApplicationConfig, ErrorHandler } from "@angular/core";
import { provideZoneChangeDetection } from "@angular/core";
import { provideRouter } from "@angular/router";
import { routes } from "./app.routes";
import { provideAnimationsAsync } from "@angular/platform-browser/animations/async";
import {
	provideHttpClient,
	withInterceptors,
	withXhr,
} from "@angular/common/http";
import { HTTP_INTERCEPTORS } from "@angular/common/http";
import { JwtInterceptor } from "./core/interceptors/jwt.interceptor";
import { errorInterceptor } from "./core/interceptors/error-interceptor.fn";

import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from "@angular/material/form-field";
import { provideToastr } from "ngx-toastr";

import { provideFirebaseApp, initializeApp } from "@angular/fire/app";
import { provideAuth, getAuth } from "@angular/fire/auth";
import { provideFirestore, getFirestore } from "@angular/fire/firestore";
import { provideStorage, getStorage } from "@angular/fire/storage";

import { GlobalErrorHandler } from "./core/services/global-error-handler.service";
import { EventEmitterService } from "./core/services/event-emitter.service";
import { AuthService } from "./core/services/auth.service";
import { MatPaginatorIntl } from "@angular/material/paginator";

import { environment } from "../environments/environment";

export const appConfig: ApplicationConfig = {
	providers: [
		provideZoneChangeDetection({ eventCoalescing: true }),
		provideRouter(routes),
		provideAnimationsAsync(),

		// AngularFire
		provideFirebaseApp(() => initializeApp(environment.firebaseConfig)),
		provideAuth(() => getAuth()),
		provideFirestore(() => getFirestore()),
		provideStorage(() => getStorage()),

		// HttpClient + DI interceptors
		provideHttpClient(withXhr(), withInterceptors([errorInterceptor])), // functional error interceptor
		{ provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true }, // class-based JWT interceptor (if used)

		// Toastr
		provideToastr({
			timeOut: 10000,
			positionClass: "toast-top-right",
			preventDuplicates: true,
			countDuplicates: true,
			resetTimeoutOnDuplicate: true,
			maxOpened: 5,
			autoDismiss: false,
			newestOnTop: true,
		}),

		// Global Material appearance
		{
			provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
			useValue: { appearance: "fill" },
		},

		// Global Error Handler (filters Router cancels; logs real errors)
		{ provide: ErrorHandler, useClass: GlobalErrorHandler },
		// App-wide services
		EventEmitterService,
		AuthService,
		MatPaginatorIntl,
	],
};
