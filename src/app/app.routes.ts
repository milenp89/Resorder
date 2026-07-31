// src/app/app.routes.ts
import { Routes } from "@angular/router";
import { authGuard } from "./core/guards/auth.guard";
import { loggedInGuard } from "./core/guards/logged-in.guard";

export const routes: Routes = [
	// Default entry route: component-based redirect (valid with guards)
	{ path: "", redirectTo: "/login", pathMatch: "full" },

	{
		path: "login",
		loadComponent: () =>
			import("./features/auth/components/login/login.component").then(
				(m) => m.LoginComponent,
			),
		canActivate: [loggedInGuard],
	},
	// Public pages (no guard)
	{
		path: "logout",
		loadComponent: () =>
			import("./features/auth/components/logout/logout.component").then(
				(m) => m.LogoutComponent,
			),
	},
	{
		path: "register",
		loadComponent: () =>
			import("./features/auth/components/register/register.component").then(
				(m) => m.RegisterComponent,
			),
	},
	{
		path: "forgot-password",
		loadComponent: () =>
			import("./features/auth/components/forgot-password/forgot-password.component").then(
				(m) => m.ForgotPasswordComponent,
			),
	},
	{
		path: "verify-email-address",
		loadComponent: () =>
			import("./features/auth/components/verify-email/verify-email.component").then(
				(m) => m.VerifyEmailComponent,
			),
	},
	// Protected pages
	{
		path: "home",
		loadComponent: () =>
			import("./features/home/home.component").then(
				(m) => m.HomeComponent,
			),
		canActivate: [authGuard], // Use only canActivate with the new functional guard
	},
	// Lazy sections (protected)
	{
		path: "profile",
		loadChildren: () =>
			import("./features/profile/profile.routes").then(
				(m) => m.PROFILE_ROUTES,
			),
		canActivate: [authGuard], // Use only canActivate with the new functional guard
		data: {
			allowedRoles: ["user", "owner", "admin", "company_owner"],
		},
	},
	{
		path: "admin",
		loadChildren: () =>
			import("./features/admin/admin.routes").then((m) => m.ADMIN_ROUTES),
		canActivate: [authGuard], // Use only canActivate with the new functional guard
		data: {
			allowedRoles: ["owner", "admin"],
		},
	},
	{
		path: "companies",
		loadChildren: () =>
			import("./features/companies/companies.routes").then(
				(m) => m.COMPANIES_ROUTES,
			),
		canActivate: [authGuard], // Use only canActivate with the new functional guard
		data: {
			allowedRoles: ["owner", "admin", "company_owner", "company_admin"],
		},
	},
	{
		path: "restaurants",
		loadChildren: () =>
			import("./features/restaurants/restaurants.routes").then(
				(m) => m.RESTAURANTS_ROUTES,
			),
		canActivate: [authGuard], // Use only canActivate with the new functional guard
		data: {
			allowedRoles: ["owner", "admin", "company_owner", "company_admin"],
		},
	},

	// Forbidden page
	{
		path: "forbidden",
		canActivate: [authGuard], // Use only canActivate with the new functional guard
		loadComponent: () =>
			import("./shared/ui/forbidden/forbidden.component").then(
				(m) => m.ForbiddenComponent,
			),
	},

	// 404
	{
		path: "**",
		canActivate: [authGuard], // Use only canActivate with the new functional guard

		loadComponent: () =>
			import("./shared/ui/not-existing/not-existing.component").then(
				(m) => m.NotExistingComponent,
			),
	},
];
