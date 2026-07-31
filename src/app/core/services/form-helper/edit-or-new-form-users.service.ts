import { Injectable, Signal, signal } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

import {
	EditOrNewUsers,
	EditOrNewUsersValidatorMessages,
} from "@shared/models/index.models";
import validationMessages_userRoles_Json from "./assets/validationMessages_userRoles.json";

@Injectable({
	providedIn: "root",
})
export class EditOrNewFormUsersService {
	constructor(private formBuilder: FormBuilder) {}
	// userId: string = localStorage.getItem("user")
	// 	? JSON.parse(localStorage.getItem("user")!).uid
	// 	: null;
	// ^ This was commented out in the original and is not used in the provided snippet.

	async getEditOrNewUserForm(
		editOrNewFormData: EditOrNewUsers = new EditOrNewUsers(),
		componentType: String,
	) {
		const editOrNewFormObject =
			await this.getEditOrNewUsersForm_basic(editOrNewFormData);

		const formValidationMessages: Signal<EditOrNewUsersValidatorMessages> =
			signal(
				validationMessages_userRoles_Json as EditOrNewUsersValidatorMessages,
			);

		const editOrNewForm: FormGroup =
			this.formBuilder.group(editOrNewFormObject);
		return {
			editOrNewForm,
			formValidationMessages: formValidationMessages(),
		};
	}

	private async getEditOrNewUsersForm_basic(
		editOrNewFormData: EditOrNewUsers = new EditOrNewUsers(),
	) {
		return {
			email: [
				editOrNewFormData.email || null,
				[Validators.required, Validators.email],
			],
			role: [editOrNewFormData.role || null, [Validators.required]],
		};
	}
}
