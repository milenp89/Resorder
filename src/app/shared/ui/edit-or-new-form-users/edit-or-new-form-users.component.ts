import {
	Component,
	HostListener,
	ChangeDetectionStrategy,
	inject,
	input,
	output,
	effect,
	signal,
	Signal,
	ChangeDetectorRef,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { ReactiveFormsModule, FormGroup } from "@angular/forms";

import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";

import {
	EditOrNewUsers,
	ValueAndText,
	FormControlValues,
	EditOrNewEmitEvent,
} from "@shared/models/index.models";
import formControlValuesJson from "./form-control-values.json";

import { EditOrNewFormUsersService } from "@core/services/form-helper/edit-or-new-form-users.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { NotificationService } from "@core/services/notification.service";

@Component({
	selector: "edit-or-new-form-users",
	templateUrl: "./edit-or-new-form-users.component.html",
	styleUrls: ["./edit-or-new-form-users.component.scss"],
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatCardModule,
		MatFormFieldModule,
		MatInputModule,
		MatSelectModule,
		MatButtonModule,
		MatIconModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditOrNewFormUsersComponent {
	private cdr = inject(ChangeDetectorRef);
	private readonly router = inject(Router);
	private readonly formService = inject(EditOrNewFormUsersService);
	private readonly notificationService = inject(NotificationService);
	private readonly helperFunctions = inject(HelperFunctionsService);

	constructor() {
		// React to input changes and initialize form/roles via signals
		effect(() => {
			const type = this.editOrNewComponentType();
			const data = this.editOrNewData();

			// Preserve original ngOnInit behavior: add waiter role for Restaurant User
			if (
				type === "Restaurant User" &&
				!this.roles.some((r) => r.value === "waiter")
			) {
				this.roles.push({ value: "waiter", text: "Сервитьор" });
			}

			// Generate form when inputs are present
			if (data && type) {
				this.generateFormAndValidationMessages();
			}
		});
	}

	// Derived flag
	isNewEntity: boolean = this.router.url.split("?")[0].endsWith("/new");

	readonly formControlValues: Signal<FormControlValues> = signal(
		formControlValuesJson as FormControlValues,
	);
	roles: ValueAndText[] = [
		{ value: "admin", text: "Администратор" },
		{ value: "operator", text: "Оператор" },
	];

	profilePictureUrl: string = "";

	// Signal-based inputs
	editOrNewData = input.required<EditOrNewUsers>();
	editOrNewComponentType = input.required<string>();
	editOrNewLoadingText = input<string>("Обновяване...");

	public editOrNewForm!: FormGroup;
	public editOrNewFormValidationMessages: any;

	// Modern outputs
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

		const active = document.activeElement as HTMLElement | null;
		const isDetailsTextareaOnFocus = active?.id === "formControl-details";
		const isCancelButtonOnFocus = active?.id === "cancel-button";
		const isSaveButtonOnFocus = active?.id === "save-button";
		const isMatSelect = active?.nodeName === "MAT-SELECT";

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

	async generateFormAndValidationMessages() {
		const res = await this.formService.getEditOrNewUserForm(
			this.editOrNewData(),
			this.editOrNewComponentType(),
		);
		this.editOrNewForm = res.editOrNewForm;
		this.editOrNewFormValidationMessages = res.formValidationMessages;

		if (this.editOrNewForm) {
			this.valueChanges_general();
		}
		// Manually trigger change detection to make the form appear.
		this.cdr.detectChanges();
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
			this.formSaved.emit({ form: this.editOrNewForm });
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
		return true;
	}

	cancel() {
		this.formCancelled.emit(true);
	}

	updatedValueCheck() {
		const currentData = this.editOrNewData(); // read signal once

		const editOrNewForm_onlyUpdatedValues: EditOrNewUsers = {
			...this.editOrNewForm.getRawValue(),
		};

		for (const key of Object.keys(
			editOrNewForm_onlyUpdatedValues,
		) as (keyof EditOrNewUsers)[]) {
			const valueFromForm = editOrNewForm_onlyUpdatedValues[key];
			const valueFromUser = currentData[key];

			if (valueFromForm == valueFromUser) {
				delete (editOrNewForm_onlyUpdatedValues as any)[key];
			}
		}

		if (Object.keys(editOrNewForm_onlyUpdatedValues).length == 0) {
			this.notificationService.warn("Няма направени промени");
			return false;
		}

		return editOrNewForm_onlyUpdatedValues;
	}

	trimEditOrNewForm() {
		// Trim spaces and other operations like convert to Number
		// Add specific normalization here if needed (e.g., email trim)
		return true;
	}
}
