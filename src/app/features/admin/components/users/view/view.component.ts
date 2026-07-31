import {
	Component,
	ViewChild,
	inject,
	signal,
	afterRenderEffect,
	ChangeDetectionStrategy,
	DestroyRef,
	Signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { from, filter, take, concatMap, switchMap, tap } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

// Import the ResponseObject to use as a type
import {
	Columns,
	SharedData,
	ResponseObject,
} from "@shared/models/index.models";
import { AuthService } from "@core/services/auth.service";
import { NotificationService } from "@core/services/notification.service";
import { DialogService } from "@core/services/dialog.service";
import { ProfilePersonalDetailsService } from "@features/profile/services/personal-details.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { StateService } from "@core/services/state.service";

import columnsJson from "./users_columns.json";
import { TableListComponent } from "@shared/ui/table-list/table-list.component";
import { FilterComponent } from "@shared/ui/filter/filter.component";
import { FlexLayoutModule, FlexModule } from "@ngbracket/ngx-layout";
import { NgxSpinnerModule } from "ngx-spinner";

type AdminRow = { id: string; data: () => any } | { id: string; data: any };

@Component({
	selector: "app-admin-users-view",
	standalone: true, // Mark as standalone
	templateUrl: "./view.component.html",
	styleUrls: ["./view.component.scss"],
	imports: [
		CommonModule,
		FlexModule,
		FlexLayoutModule,
		NgxSpinnerModule,
		FilterComponent,
		TableListComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsersViewComponent {
	// Services
	private readonly dialogService = inject(DialogService);
	private readonly notificationService = inject(NotificationService);
	private readonly router = inject(Router);
	private readonly profileService = inject(ProfilePersonalDetailsService);
	public readonly helperFunctions = inject(HelperFunctionsService);
	private readonly stateService = inject(StateService);
	private readonly authService = inject(AuthService);
	private readonly destroyRef = inject(DestroyRef);

	// Inputs for shared components
	readonly componentType = "Users";
	readonly columns: Signal<Columns[]> = signal(columnsJson as Columns[]);

	// Child refs
	@ViewChild(TableListComponent, { static: true })
	tableListComponent!: TableListComponent;
	@ViewChild(FilterComponent, { static: true })
	filterComponent!: FilterComponent;

	// Auth user id resolved once
	private readonly requesterUid: string | null = this.authService.userId();

	// Ensure we only trigger the first refresh once
	private didInitialRefresh = signal(false);

	constructor() {
		// Update card title and trigger initial table refresh after first render
		afterRenderEffect(() => {
			this.stateService.setData({
				matCardTitle: "Преглед на потребителите на ResOrder App",
			});
			if (!this.didInitialRefresh() && this.tableListComponent) {
				this.tableListComponent.refreshOnDemand();
				this.didInitialRefresh.set(true);
			}
		});
	}

	editUserProfile = (row: AdminRow) => {
		const userId = row.id;
		if (!this.requesterUid) {
			this.router.navigate(["/logout"]);
			return;
		}
		if (this.requesterUid === userId) {
			this.router.navigate(["/profile/edit"]);
		} else {
			this.router.navigate([`/admin/users/${userId}/edit`]);
		}
	};

	deleteUserProfile = (row: AdminRow): void => {
		const userId = row.id;
		const dataObj =
			typeof (row as any).data === "function"
				? (row as any).data()
				: (row as any).data;
		const userEmail: string = dataObj?.email ?? "";

		if (userId === this.requesterUid) {
			this.notificationService.warn(
				"Не можете да изтриете собствения си профил от това меню.",
			);
			return;
		}

		const firstMsg = `Изтрий профила на ${userEmail} и всички свързани с него данни?`;
		const secondMsg = `Сигурни ли сте, че искате да изтриете профила на ${userEmail}?`;

		this.dialogService
			.openConfirmDialog(firstMsg)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				concatMap(() =>
					this.dialogService
						.openConfirmDialog(secondMsg)
						.afterClosed(),
				),
				take(1),
				filter((res): res is true => res === true),
				switchMap(() =>
					from(this.profileService.deleteUserProfile(userId)),
				),
				// *** MODIFICATION START ***
				// The `tap` operator now receives a ResponseObject instead of a boolean.
				tap((response: ResponseObject) => {
					// Check for a success message from the service/cloud function.
					if (response.message) {
						this.notificationService.success(
							`Профилът на ${userEmail} беше изтрит успешно.`,
						);
						this.tableListComponent.refreshOnDemand();
					}
					// Check for a specific error message.
					else if (response.errorMessage) {
						this.notificationService.warn(
							`Изтриването на ${userEmail} е неуспешно: ${response.errorMessage}`,
						);
					}
					// Fallback for any unexpected cases.
					else {
						this.notificationService.error(
							`Възникна неочаквана грешка при опит за изтриване на ${userEmail}.`,
						);
					}
				}),
				// *** MODIFICATION END ***
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();
	};

	ngOnDestroy() {
		// Clear shared title when leaving
		this.stateService.setData(new SharedData());
	}
}
