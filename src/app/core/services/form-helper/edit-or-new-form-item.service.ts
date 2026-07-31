import { Injectable, Signal, signal } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

import {
	ItemForm,
	ItemValidatorMessages,
	ParentItem,
} from "@shared/models/index.models";
import validationMessages_items_Json from "./assets/validationMessages_items.json";

@Injectable({
	providedIn: "root",
})
export class EditOrNewFormItemService {
	constructor(private formBuilder: FormBuilder) {}

	// userId: string = localStorage.getItem("user")
	// 	? JSON.parse(localStorage.getItem("user")!).uid
	// 	: null;
	// ^ This was commented out in the original and is not used in the provided snippet.
	//   If it were used, it would be refactored to a signal and its initialization
	//   would be handled within an effect or a dedicated service for user state.

	async getEditOrNewItemForm(
		editOrNewFormData: ItemForm = new ItemForm(),
		componentType: String,
		isGeneralItem: boolean = false,
	) {
		let editOrNewFormObject =
			await this.getEditOrNewItemForm_basic(editOrNewFormData);

		const formValidationMessages: Signal<ItemValidatorMessages> = signal(
			validationMessages_items_Json as ItemValidatorMessages,
		);

		if (isGeneralItem) {
			editOrNewFormObject = {
				...editOrNewFormObject,
				...(await this.getEditOrNewForm_parentItem(
					editOrNewFormData as ParentItem,
				)),
			};
		}

		const editOrNewForm: FormGroup =
			this.formBuilder.group(editOrNewFormObject);

		return {
			editOrNewForm,
			formValidationMessages: formValidationMessages(),
		};
	}

	private async getEditOrNewItemForm_basic(
		editOrNewFormData: ItemForm = new ItemForm(),
	) {
		return {
			name: [editOrNewFormData.name || null, [Validators.required]],
			categories: [
				Array.isArray(editOrNewFormData.categories) &&
				editOrNewFormData.categories.length > 0
					? [editOrNewFormData.categories]
					: [],
				[Validators.required],
			],
			ingredients: [
				Array.isArray(editOrNewFormData.ingredients) &&
				editOrNewFormData.ingredients.length > 0
					? [editOrNewFormData.ingredients]
					: [],
			],
			imageUrl: [editOrNewFormData.imageUrl || null],
		};
	}

	private async getEditOrNewForm_parentItem(
		editOrNewFormData: ParentItem = new ParentItem(),
	) {
		return {
			parentItemId: [editOrNewFormData.parentItemId || null],
			useParentItem: [editOrNewFormData.useParentItem || false],
		};
	}
}
