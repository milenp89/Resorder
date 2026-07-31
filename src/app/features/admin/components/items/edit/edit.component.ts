import {
	Component,
	OnInit,
	OnDestroy,
	inject,
	signal,
	computed,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Router } from "@angular/router";
import { FormGroup } from "@angular/forms";
import { NgxSpinnerService, NgxSpinnerComponent } from "ngx-spinner";

import { ItemsService } from "../../../services/items.service";
import { NotificationService } from "@core/services/notification.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { AuthService } from "@core/services/auth.service";

import { HelperFunctionsService } from "@core/utils/helper-functions.service";

import { StateService } from "@core/services/state.service";
import { RestaurantsService } from "@features/restaurants/services/restaurants.service";

import {
	EditOrNewEmitEvent,
	Item,
	ItemForm,
	ParentItem,
	Restaurant,
	SharedData,
} from "@shared/models/index.models";
import { EditOrNewFormItemComponent } from "@shared/ui/edit-or-new-form-item/edit-or-new-form-item.component";
import { CommonModule } from "@angular/common";

@Component({
	selector: "app-admin-items-edit-or-new",
	templateUrl: "./edit.component.html",
	styleUrls: ["./edit.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CommonModule, EditOrNewFormItemComponent, NgxSpinnerComponent],
})
export class AdminItemsEditOrNewComponent implements OnInit, OnDestroy {
	// Functional DI with inject() per Angular 20 best practices
	private readonly itemsService = inject(ItemsService);
	private readonly router = inject(Router);
	private readonly spinnerService = inject(NgxSpinnerService);
	private readonly notificationService = inject(NotificationService);
	private readonly stateService = inject(StateService);
	private readonly restaurantsService = inject(RestaurantsService);
	private readonly firestoreShared = inject(FirestoreSharedService);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly authService = inject(AuthService);

	public readonly uId = computed<string>(
		() => this.authService.currentUser()!.uid ?? "",
	);

	// Derived URL flags/ids (kept as simple values to preserve original behavior)
	private readonly isNewItem: boolean = this.router.url
		.split("?")[0]
		.endsWith("/new");

	// Signals for component state (Angular 20 best practices)
	public restaurantData = signal<Restaurant | null>(null);
	public itemData = signal<ItemForm | null>(null);

	public componentType: string = "Item";
	public fallbackImage: string = "/assets/dummy-item.png";
	public saveLoadingText: string = this.isNewItem
		? "Артикула се създава..."
		: "Артикула се обновява...";
	public loadingDataText: string = "Детайлите за артикула се зареждат...";

	isRestaurantItem: boolean =
		this.router.url.split("restaurants/").length === 2;
	restaurantId: string = this.isRestaurantItem
		? this.router.url.split("restaurants/")[1].split("/")[0]
		: "";

	itemId: string = this.isRestaurantItem
		? (this.router.url.split("/restaurant-items/").pop() ?? "").split(
				"/edit",
			)[0]
		: (this.router.url.split("/items/").pop() ?? "").split("/edit")[0];

	ngOnInit(): void {
		this.spinnerService.show("loadingData");
		this.getItemAndPrepareData();
	}

	private async getItemData(): Promise<Item | null> {
		const itemData: Item | null = await this.itemsService.getItem(
			this.uId(),
			this.itemId,
			this.isRestaurantItem
				? `restaurants/${this.restaurantId}/restaurantItems`
				: "generalItems",
		);

		if (itemData?.useParentItem && itemData.parentItemRef) {
			const parentItemData: Item =
				(await this.firestoreShared.getDocumentByRef(
					itemData.parentItemRef,
				)) as unknown as Item;

			parentItemData.createdAt = itemData.createdAt;
			parentItemData.updatedAt = itemData.updatedAt;
			parentItemData.parentItemId = itemData.parentItemId;
			parentItemData.useParentItem = itemData.useParentItem;
			parentItemData.parentItemRef = itemData.parentItemRef;
			parentItemData.price = itemData.price;
			parentItemData.quantity = itemData.quantity;
			parentItemData.doc = itemData.doc;

			return { ...parentItemData };
		}

		return itemData;
	}

	private async getRestaurantData(): Promise<Restaurant | null> {
		const data = (await this.restaurantsService.getRestaurant(
			this.uId(),
			this.restaurantId,
		)) as Restaurant | null;
		this.restaurantData.set(data ?? null);
		return data;
	}

	private async getItemAndPrepareData(): Promise<void> {
		if (this.isRestaurantItem) {
			await this.getRestaurantData();
		}

		if (!this.isNewItem) {
			const item = await this.getItemData();
			if (!item || item == null) {
				this.notificationService.warn(
					"Артикула не може да бъде зареден",
				);
				this.spinnerService.hide("loadingData");
				this.saveItem_cancel_returnToList();
				return;
			} else {
				this.itemData.set(item as unknown as ItemForm);
				this.stateService.setData({
					matCardTitle: `Редактирай артикул "${(item as ItemForm).name}" ${
						this.isRestaurantItem
							? ` на ресторант ${this.restaurantData()?.name ?? ""}`
							: ""
					}`,
				});
			}
		} else {
			this.stateService.setData({
				matCardTitle: `Нов артикул ${this.isRestaurantItem ? ` на ресторант ${this.restaurantData()?.name ?? ""}` : ""}`,
			});
			this.itemData.set(new ItemForm());
		}

		this.spinnerService.hide("loadingData");
	}

	async saveItem(data: EditOrNewEmitEvent) {
		const itemForm: FormGroup = data.form;

		let parentItemData: ParentItem | undefined;

		if (itemForm.value.useParentItem && itemForm.value.parentItemId) {
			parentItemData = (await this.firestoreShared.getDocumentByExactPath(
				`generalItems/${itemForm.value.parentItemId}`,
			)) as unknown as ParentItem;
		}

		if (this.isNewItem) {
			const validForm_afterAdditionalChecks =
				await this.makeAdditionalChecksForItem(
					itemForm,
					parentItemData,
				);

			if (!validForm_afterAdditionalChecks) {
				if (!parentItemData) {
					itemForm
						.get("name")
						?.setErrors(
							this.restaurantData()
								? { RestaurantItemNameAlreadyTaken: true }
								: { ItemNameAlreadyTaken: true },
						);
					this.helperFunctions.focusOnSpecificFormControl("name");
					itemForm.get("name")?.markAsTouched();
					return false;
				} else {
					this.notificationService.warn(
						`Артикул ${parentItemData.name} вече съществува.`,
					);
					return false;
				}
			}

			this.spinnerService.show("saveLoading");
			const itemCreated = await this.itemsService.createItem(
				this.uId(),
				itemForm.getRawValue(),
				this.isRestaurantItem
					? `restaurants/${this.restaurantId}/restaurantItems`
					: "generalItems",
			);

			if (itemCreated) {
				this.notificationService.success("Артикула е добавен");
			} else {
				this.notificationService.warn("Артикула не е добавен");
			}
		} else {
			const itemUserForm_onlyUpdatedValues =
				data.updatedValues as ItemForm;
			const validForm_afterAdditionalChecks =
				await this.makeAdditionalChecksForItem(
					itemForm,
					itemUserForm_onlyUpdatedValues,
				);
			if (!validForm_afterAdditionalChecks) {
				itemForm
					.get("name")
					?.setErrors(
						this.restaurantData()
							? { RestaurantItemNameAlreadyTaken: true }
							: { ItemNameAlreadyTaken: true },
					);
				this.helperFunctions.focusOnSpecificFormControl("name");
				itemForm.get("name")?.markAsTouched();
				return false;
			}

			this.spinnerService.show("saveLoading");

			const itemUpdated = await this.itemsService.updateItem(
				this.uId(),
				this.itemId,
				itemUserForm_onlyUpdatedValues,
				this.isRestaurantItem
					? `restaurants/${this.restaurantId}/restaurantItems`
					: "generalItems",
			);
			if (itemUpdated) {
				this.notificationService.success("Артикула е обновен");
			} else {
				this.notificationService.warn("Артикула не е обновен");
				this.spinnerService.hide("saveLoading");
				return false;
			}
		}

		this.spinnerService.hide("saveLoading");
		this.saveItem_cancel_returnToList();
		return true;
	}

	private async makeAdditionalChecksForItem(
		itemForm: FormGroup,
		itemFormValues: Item = itemForm.getRawValue(),
	) {
		if (itemFormValues.name) {
			if (this.isRestaurantItem) {
				const itemsReturned =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						`restaurants/${this.restaurantId}/restaurantItems`,
						"name",
						itemFormValues.name,
						null,
						1,
					);
				if (itemsReturned.length > 0) {
					return false;
				} else {
					// Check for name in General Items when parentItem is used
					const parentItemsReturned =
						await this.firestoreShared.getDocumentsByKeyAndValue(
							"generalItems",
							"name",
							itemFormValues.name,
							null,
							1,
						);

					if (parentItemsReturned.length > 0) {
						const parentId: string | null | undefined =
							itemFormValues.doc?.id ??
							itemFormValues.parentItemId;
						const restaurantItemContainingTheParentItemId =
							await this.firestoreShared.getDocumentsByKeyAndValue(
								`restaurants/${this.restaurantId}/restaurantItems`,
								"parentItemId",
								parentId,
								null,
								1,
							);

						if (
							restaurantItemContainingTheParentItemId.length > 0
						) {
							return false;
						}
					}
				}
			} else {
				const itemsReturned =
					await this.firestoreShared.getDocumentsByKeyAndValue(
						"generalItems",
						"name",
						itemFormValues.name,
						null,
						1,
					);
				if (itemsReturned.length > 0) {
					return false;
				}
			}
		}

		return true; // Form is valid
	}

	saveItem_cancel_returnToList(cancelled: boolean = false) {
		if (cancelled) {
			if (this.isNewItem) {
				this.notificationService.info(
					"Създаването на артикула е отказано",
				);
			} else {
				this.notificationService.info(
					"Обновяването на артикула е отказано",
				);
			}
		}

		if (this.isNewItem) {
			this.helperFunctions.navigateBackSegments(1);
		} else {
			this.helperFunctions.navigateBackSegments(2);
		}
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
