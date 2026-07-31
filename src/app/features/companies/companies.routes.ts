import { Routes } from "@angular/router";
export const COMPANIES_ROUTES: Routes = [
	{
		path: "",
		loadComponent: () =>
			import("./components/main/companies.component").then(
				(m) => m.CompaniesMainComponent,
			),
		children: [
			{
				path: "",
				loadComponent: () =>
					import("./components/view/view.component").then(
						(m) => m.CompaniesViewComponent,
					),
			},
			{
				path: "new",
				loadComponent: () =>
					import("./components/edit/edit.component").then(
						(m) => m.CompaniesEditOrNewComponent,
					),
			},
			{
				path: ":id/edit",
				loadComponent: () =>
					import("./components/edit/edit.component").then(
						(m) => m.CompaniesEditOrNewComponent,
					),
			},
			{
				path: ":id/company-users",
				loadComponent: () =>
					import("./components/users/view/view.component").then(
						(m) => m.CompaniesCompanyUsersViewComponent,
					),
			},
			{
				path: ":id/company-users/new",
				loadComponent: () =>
					import("./components/users/edit/edit.component").then(
						(m) => m.CompaniesCompanyUsersEditOrNewComponent,
					),
			},
			{
				path: ":id/company-users/:userId/edit",
				loadComponent: () =>
					import("./components/users/edit/edit.component").then(
						(m) => m.CompaniesCompanyUsersEditOrNewComponent,
					),
			},
			{
				path: ":id/company-users/new/edit",
				redirectTo: ":id/company-users/new",
				pathMatch: "full",
			},
		],
	},
];
