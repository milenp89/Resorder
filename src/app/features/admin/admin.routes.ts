// In app/features/admin/admin.routes.ts

import { Routes } from "@angular/router";

// This is your main layout component for the entire /admin section.
// Ensure it has a <router-outlet></router-outlet> in its template.
import { AdminMainComponent } from "./components/main/admin.component";

export const ADMIN_ROUTES: Routes = [
	{
		path: "",
		component: AdminMainComponent,
		children: [
			// --- USERS ---
			{
				path: "users",
				children: [
					{
						path: "",
						loadComponent: () =>
							import("./components/users/view/view.component").then(
								(m) => m.AdminUsersViewComponent,
							),
					},
					{
						path: ":id/edit",
						loadComponent: () =>
							import("@features/profile/components/personal-details/edit/edit.component").then(
								(m) => m.ProfilePersonalDetailsEditComponent,
							),
					},
				],
			},

			// --- COMPANIES ---
			{
				path: "companies",
				children: [
					{
						path: "",
						loadComponent: () =>
							import("@features/companies/components/view/view.component").then(
								(m) => m.CompaniesViewComponent,
							),
					},
					{
						path: "new",
						loadComponent: () =>
							import("@features/companies/components/edit/edit.component").then(
								(m) => m.CompaniesEditOrNewComponent,
							),
					},
					{
						path: ":id/edit",
						loadComponent: () =>
							import("@features/companies/components/edit/edit.component").then(
								(m) => m.CompaniesEditOrNewComponent,
							),
					},
					{
						path: ":id/company-users",
						loadComponent: () =>
							import("@features/companies/components/users/view/view.component").then(
								(m) => m.CompaniesCompanyUsersViewComponent,
							),
					},
					{
						path: ":id/company-users/new",
						loadComponent: () =>
							import("@features/companies/components/users/edit/edit.component").then(
								(m) =>
									m.CompaniesCompanyUsersEditOrNewComponent,
							),
					},
					{
						path: ":id/company-users/:userId/edit",
						loadComponent: () =>
							import("@features/companies/components/users/edit/edit.component").then(
								(m) =>
									m.CompaniesCompanyUsersEditOrNewComponent,
							),
					},
				],
			},

			// --- RESTAURANTS (CORRECTED AND MERGED) ---
			{
				path: "restaurants",
				children: [
					{
						path: "",
						// The list of all restaurants in the admin view
						loadComponent: () =>
							import("@features/restaurants/components/view/view.component").then(
								(m) => m.RestaurantsViewComponent,
							),
					},
					{
						path: "new",
						loadComponent: () =>
							import("@features/restaurants/components/edit/edit.component").then(
								(m) => m.RestaurantsEditOrNewComponent,
							),
					},
					{
						path: ":id/edit",
						loadComponent: () =>
							import("@features/restaurants/components/edit/edit.component").then(
								(m) => m.RestaurantsEditOrNewComponent,
							),
					},
					// Sub-feature: Users for a specific restaurant
					{
						path: ":id/restaurant-users",
						loadComponent: () =>
							import("@features/restaurants/components/users/view/view.component").then(
								(m) =>
									m.RestaurantsRestaurantUsersViewComponent,
							),
					},
					{
						path: ":id/restaurant-users/new",
						loadComponent: () =>
							import("@features/restaurants/components/users/edit/edit.component").then(
								(m) =>
									m.RestaurantsRestaurantUsersEditOrNewComponent,
							),
					},
					{
						path: ":id/restaurant-users/:userId/edit",
						loadComponent: () =>
							import("@features/restaurants/components/users/edit/edit.component").then(
								(m) =>
									m.RestaurantsRestaurantUsersEditOrNewComponent,
							),
					},
					// Sub-feature: Tables for a specific restaurant
					{
						path: ":id/tables",
						loadComponent: () =>
							import("@features/restaurants/components/tables/view/view.component").then(
								(m) =>
									m.RestaurantsRestaurantTablesViewComponent,
							),
					},
					{
						path: ":id/tables/new",
						loadComponent: () =>
							import("@features/restaurants/components/tables/edit/edit.component").then(
								(m) =>
									m.RestaurantsRestaurantTablesEditOrNewComponent,
							),
					},
					{
						path: ":id/tables/:tableId/edit",
						loadComponent: () =>
							import("@features/restaurants/components/tables/edit/edit.component").then(
								(m) =>
									m.RestaurantsRestaurantTablesEditOrNewComponent,
							),
					},
				],
			},

			// --- ITEMS ---
			{
				path: "items",
				children: [
					{
						path: "",
						loadComponent: () =>
							import("./components/items/view/view.component").then(
								(m) => m.AdminItemsViewComponent,
							),
					},
					{
						path: "new",
						loadComponent: () =>
							import("./components/items/edit/edit.component").then(
								(m) => m.AdminItemsEditOrNewComponent,
							),
					},
					{
						path: ":id/edit",
						loadComponent: () =>
							import("./components/items/edit/edit.component").then(
								(m) => m.AdminItemsEditOrNewComponent,
							),
					},
				],
			},

			// --- DEFAULT REDIRECT ---
			{
				path: "",
				redirectTo: "users", // Default section to show when visiting /admin
				pathMatch: "full",
			},
		],
	},
];
