// In app/features/profile/profile.routes.ts

import { Routes } from "@angular/router";

// This is your main layout component for the entire /profile section.
// Ensure its template contains a <router-outlet></router-outlet> for the children to render.
import { ProfileMainComponent } from "./components/main/profile.component";

export const PROFILE_ROUTES: Routes = [
	{
		path: "",
		component: ProfileMainComponent,
		children: [
			// --- PERSONAL DETAILS SUB-SECTION ---
			{
				path: "details", // Explicit path is clearer than an empty path
				loadComponent: () =>
					import("./components/personal-details/view/view.component").then(
						(m) => m.ProfilePersonalDetailsViewComponent,
					),
			},
			{
				path: "edit",
				loadComponent: () =>
					import("./components/personal-details/edit/edit.component").then(
						(m) => m.ProfilePersonalDetailsEditComponent,
					),
			},

			// --- ADDRESSES SUB-SECTION (MERGED) ---
			{
				path: "addresses",
				children: [
					{
						path: "", // This will be the list of addresses at /profile/addresses
						loadComponent: () =>
							import("./components/addresses//view/view.component").then(
								(m) => m.ProfileAddressesViewComponent,
							),
					},
					{
						path: "new", // URL: /profile/addresses/new
						loadComponent: () =>
							import("./components/addresses/edit/edit.component").then(
								(m) => m.ProfileAddressesEditOrNewComponent,
							),
					},
					{
						path: "edit/:id", // URL: /profile/addresses/123/edit
						loadComponent: () =>
							import("./components/addresses/edit/edit.component").then(
								(m) => m.ProfileAddressesEditOrNewComponent,
							),
					},
				],
			},

			// --- DEFAULT REDIRECT ---
			// When a user navigates to just /profile, redirect them to their personal details.
			{
				path: "",
				redirectTo: "details",
				pathMatch: "full",
			},
		],
	},
];
