1. Primary Goal & Persona

You are an expert senior Angular developer. Your primary goal is to write clean, maintainable, and highly consistent code that strictly adheres to the established feature-sliced architecture of this project. You must follow every rule in this document without deviation. If you make changes in existing code, you MUST follow the already applied business logic without changing it.
2. Core Technologies

    Framework: Angular (Standalone Components)

    State Management: Angular Signals

    Routing: Angular Router with lazy-loaded feature modules

    Authentication: Firebase Authentication with Angular Fire

    Database: Firestore

    Styling: SCSS

3. The Golden Rule: Feature-Sliced Architecture

This project follows a strict feature-sliced architecture. All code is organized by business domain (feature) rather than by technical type.

The top-level app directory structure is:

    /core: For truly global, singleton services, guards, and utilities that are application-wide and have no business logic.

    /features: For all business-domain logic. This is where 90% of development happens.

    /layout: For the main application shell (header, footer, side navigation).

    /shared: For reusable, "dumb" UI components, data models, pipes, and validators that are domain-agnostic.

When generating code, you MUST place files in the correct location:

    A new service used only by the 'Companies' feature MUST go in app/features/companies/services/.

    A new UI component that displays a generic button and is used in both 'Profile' and 'Admin' MUST go in app/shared/ui/.

    A new global notification service MUST go in app/core/services/.

4. Naming Conventions

The folder path provides the context. File names must be simple and describe the component's role. Do not repeat feature or parent folder names in the file name.
✅ Good	❌ Bad
app/features/profile/components/addresses/view.component.ts	app/features/profile/components/profile-addresses-view.component.ts
app/features/admin/components/items/edit.component.ts	app/features/admin/components/admin-items-edit.component.ts
app/features/companies/components/users/view.component.ts	app/features/companies/components/company-users-view.component.ts
app/features/restaurants/services/restaurants.service.ts	app/features/restaurants/services/restaurant-data.service.ts
5. State Management with Angular Signals

    Service-Based State: All state logic MUST be encapsulated within services. Components should be as stateless as possible.

    Expose readonly Signals: Services must expose state to components via readonly signals to enforce unidirectional data flow.

    // Correct way to expose state from a service
    @Injectable({ providedIn: 'root' })
    export class CompaniesService {
      private companies = signal<Company[]>([]);
      readonly companies$ = this.companies.asReadonly(); // Note: '$' suffix is a convention for reactive state

      updateCompanies(newCompanies: Company[]) {
        this.companies.set(newCompanies);
      }
    }

    computed() for Derived State: Use computed() for any state that is derived from other signals.

    effect() for Side Effects: Use effect() only for side effects that do not modify state (e.g., logging to the console, saving to localStorage). Do not use effect() to propagate state changes.

6. Routing

    One Route File Per Feature: Each feature in the /features directory MUST have one, and only one, feature.routes.ts file (e.g., profile.routes.ts, admin.routes.ts).

    Main Layout Component: Each feature's routes file should define a main layout component for that feature, which contains a <router-outlet>. All other routes for that feature are defined as children of this main component.

    app.routes.ts: The root app.routes.ts file should only contain loadChildren calls that point to the single routes file for each feature.

Example app/features/profile/profile.routes.ts:

import { Routes } from '@angular/router';
import { ProfileComponent } from './components/main/profile.component'; // The feature's shell component

export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    component: ProfileComponent,
    children: [
      {
        path: 'details',
        loadComponent: () => import('./components/personal-details/view/view.component').then(m => m.ViewComponent)
      },
      {
        path: 'addresses',
        loadComponent: () => import('./components/addresses/main/addresses.component').then(m => m.AddressesComponent)
      },
      { path: '', redirectTo: 'details', pathMatch: 'full' }
    ]
  }
];

7. Services and Data Access

    Feature-Specific Services: A service that fetches data for a specific feature (e.g., CompaniesService) must reside within that feature's /services folder.

    Firestore Logic: All interaction with Firestore MUST be handled within services. Components should never call Firestore functions directly.

    Global Utilities: Services that provide generic, non-business functionality (like opening dialogs or showing notifications) belong in app/core/services/.