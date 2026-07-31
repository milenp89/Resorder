import { Routes } from "@angular/router";

export const RESTAURANTS_ROUTES: Routes = [
	{
		path: "",
		loadComponent: () =>
			import("./components/main/restaurants.component").then(
				(m) => m.RestaurantsMainComponent,
			),
		children: [
			{
				path: "",
				loadComponent: () =>
					import("./components/view/view.component").then(
						(m) => m.RestaurantsViewComponent,
					),
			},
			{
				path: "new",
				loadComponent: () =>
					import("./components/edit/edit.component").then(
						(m) => m.RestaurantsEditOrNewComponent,
					),
			},
			{
				path: ":id/edit",
				loadComponent: () =>
					import("./components/edit/edit.component").then(
						(m) => m.RestaurantsEditOrNewComponent,
					),
			},
			{ path: "new/edit", redirectTo: "new", pathMatch: "full" },

			// Restaurant users
			{
				path: ":id/restaurant-users",
				loadComponent: () =>
					import("./components/users/view/view.component").then(
						(m) => m.RestaurantsRestaurantUsersViewComponent,
					),
			},
			{
				path: ":id/restaurant-users/new",
				loadComponent: () =>
					import("./components/users/edit/edit.component").then(
						(m) => m.RestaurantsRestaurantUsersEditOrNewComponent,
					),
			},
			{
				path: ":id/restaurant-users/:userId/edit",
				loadComponent: () =>
					import("./components/users/edit/edit.component").then(
						(m) => m.RestaurantsRestaurantUsersEditOrNewComponent,
					),
			},
			{
				path: ":id/restaurant-users/new/edit",
				redirectTo: ":id/restaurant-users/new",
				pathMatch: "full",
			},

			// Restaurant tables
			{
				path: ":id/restaurant-tables",
				loadComponent: () =>
					import("./components/tables/view/view.component").then(
						(m) => m.RestaurantsRestaurantTablesViewComponent,
					),
			},
			{
				path: ":id/restaurant-tables/new",
				loadComponent: () =>
					import("./components/tables/edit/edit.component").then(
						(m) => m.RestaurantsRestaurantTablesEditOrNewComponent,
					),
			},
			{
				path: ":id/restaurant-tables/:tableId/edit",
				loadComponent: () =>
					import("./components/tables/edit/edit.component").then(
						(m) => m.RestaurantsRestaurantTablesEditOrNewComponent,
					),
			},
			{
				path: ":id/restaurant-tables/new/edit",
				redirectTo: ":id/restaurant-tables/new",
				pathMatch: "full",
			},

			// Restaurant items (admin items screens reused under restaurant context)
			{
				path: ":id/restaurant-items",
				loadComponent: () =>
					import("@features/admin//components/items/view/view.component").then(
						(m) => m.AdminItemsViewComponent,
					),
			},
			{
				path: ":id/restaurant-items/new",
				loadComponent: () =>
					import("@features/admin//components/items/edit/edit.component").then(
						(m) => m.AdminItemsEditOrNewComponent,
					),
			},
			{
				path: ":id/restaurant-items/:itemId/edit",
				loadComponent: () =>
					import("@features/admin//components/items/edit/edit.component").then(
						(m) => m.AdminItemsEditOrNewComponent,
					),
			},
		],
	},
];
