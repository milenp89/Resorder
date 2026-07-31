import {
	Component,
	HostListener,
	Input,
	ChangeDetectionStrategy,
	computed,
	inject,
	signal,
	output,
	Signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { ReactiveFormsModule, FormGroup } from "@angular/forms";
import { Router } from "@angular/router";
import {
	EditOrNewUsers,
	ValueAndText,
	FormControlValues,
	EditOrNewEmitEvent,
	EditOrNewUsersValidatorMessages,
} from "@shared/models/index.models";
import { NotificationService } from "@core/services/notification.service";

import formControlValuesJson from "./form-control-values.json";

import { EditOrNewFormUsersService } from "@core/services/form-helper/edit-or-new-form-users.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";

// Angular Material imports commonly used with forms/dialog/select.
// Ensure these are installed and available in your project.
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { MatDialogModule } from "@angular/material/dialog";

@Component({
	selector: "app-restaurant-tables-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrl: "./edit.component.scss",
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatFormFieldModule,
		MatInputModule,
		MatSelectModule,
		MatButtonModule,
		MatDialogModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RestaurantsRestaurantTablesEditOrNewComponent {
	private readonly router = inject(Router);
	private readonly formService = inject(EditOrNewFormUsersService);
	private readonly notificationService = inject(NotificationService);
	private readonly helperFunctions = inject(HelperFunctionsService);

	private readonly _isNewEntity = computed(() =>
		this.router.url.split("?")[0].endsWith("/new"),
	);

	get isNewEntity(): boolean {
		return this._isNewEntity();
	}

	readonly formControlValues: Signal<FormControlValues> = signal(
		formControlValuesJson as FormControlValues,
	);

	private readonly _roles = signal<ValueAndText[]>([
		{ value: "admin", text: "Администратор" },
		{ value: "operator", text: "Оператор" },
	]);

	get roles(): ValueAndText[] {
		return this._roles();
	}

	profilePictureUrl: string = "";

	@Input({ required: true }) editOrNewData!: EditOrNewUsers;
	@Input({ required: true }) editOrNewComponentType!: string;
	@Input() editOrNewLoadingText: string = "Обновяване...";

	public editOrNewForm!: FormGroup;
	public editOrNewFormValidationMessages!: EditOrNewUsersValidatorMessages;

	formSaved = output<EditOrNewEmitEvent>();
	formCancelled = output<boolean>();

	@HostListener("document:keydown", ["$event"]) onKeydownHandler(
		event: KeyboardEvent,
	) {
		const isMatContainerOpened =
			document.getElementsByTagName("mat-dialog-container").length > 0;
		if (event.key === "Escape" && !isMatContainerOpened) {
			this.cancel();
		}

		const isDetailsTextareaOnFocus =
			document.activeElement!.id === "formControl-details";
		const isCancelButtonOnFocus =
			document.activeElement!.id === "cancel-button";
		const isSaveButtonOnFocus =
			document.activeElement!.id === "save-button";
		const isMatSelect = document.activeElement!.nodeName === "MAT-SELECT";

		if (
			event.key === "Enter" &&
			!isMatContainerOpened &&
			!isDetailsTextareaOnFocus &&
			!isCancelButtonOnFocus &&
			!isSaveButtonOnFocus &&
			!isMatSelect
		) {
			this.save();
		}
	}

	ngOnInit(): void {
		if (this.editOrNewComponentType === "Restaurant User") {
			this._roles.update((r) => [
				...r,
				{ value: "waiter", text: "Сервитьор" },
			]);
		}
		this.generateFormAndValidationMessages();
	}

	async generateFormAndValidationMessages() {
		const userDataAndValidationMessages =
			await this.formService.getEditOrNewUserForm(
				this.editOrNewData,
				this.editOrNewComponentType,
			);
		this.editOrNewForm = userDataAndValidationMessages.editOrNewForm;

		this.editOrNewFormValidationMessages =
			userDataAndValidationMessages.formValidationMessages;

		if (this.editOrNewForm) {
			this.valueChanges_general();
		}
	}

	valueChanges_general() {
		// EditOrNew Form status changes checks
		// Country Codes status and value checks
	}

	async save() {
		if (this.editOrNewForm.invalid) {
			this.editOrNewForm.markAllAsTouched();
			this.helperFunctions.focusOnInvalidFormControl(this.editOrNewForm);
			return false;
		}

		await this.trimEditOrNewForm();

		if (this.isNewEntity) {
			this.formSaved.emit({
				form: this.editOrNewForm,
			});
		} else {
			const editOrNewForm_onlyUpdatedValues =
				await this.updatedValueCheck();

			if (editOrNewForm_onlyUpdatedValues) {
				this.formSaved.emit({
					form: this.editOrNewForm,
					updatedValues: editOrNewForm_onlyUpdatedValues,
				});
			} else {
				return false;
			}
		}
	}

	cancel() {
		this.formCancelled.emit(true);
	}

	updatedValueCheck() {
		const editOrNewForm_onlyUpdatedValues: EditOrNewUsers = {
			...this.editOrNewForm.getRawValue(),
		};
		Object.keys(editOrNewForm_onlyUpdatedValues).forEach((key) => {
			const valueFromForm =
				editOrNewForm_onlyUpdatedValues[
					key as keyof typeof editOrNewForm_onlyUpdatedValues
				];

			const valueFromUser =
				this.editOrNewData[key as keyof typeof this.editOrNewData];

			if (valueFromForm === valueFromUser) {
				delete editOrNewForm_onlyUpdatedValues[
					key as keyof typeof editOrNewForm_onlyUpdatedValues
				];
			}
		});

		if (Object.keys(editOrNewForm_onlyUpdatedValues).length === 0) {
			this.notificationService.warn("Няма направени промени");
			return false;
		}

		return editOrNewForm_onlyUpdatedValues;
	}

	trimEditOrNewForm() {
		// Trim spaces and other operations like convert to Number
		return true;
	}
}
