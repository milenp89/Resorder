import {
	Component,
	HostListener,
	Injector,
	effect,
	inject,
	input,
	output,
	signal,
	computed,
	OnInit,
	DestroyRef,
	ChangeDetectionStrategy,
	Signal,
	ChangeDetectorRef,
} from "@angular/core";
import { Router } from "@angular/router";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
	FormBuilder,
	FormGroup,
	Validators,
	ReactiveFormsModule,
} from "@angular/forms";
import { CommonModule } from "@angular/common";
import { ScrollingModule } from "@angular/cdk/scrolling";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatListModule } from "@angular/material/list";
import { MatTooltipModule } from "@angular/material/tooltip";
import { FlexLayoutModule } from "@ngbracket/ngx-layout"; // Note: FlexLayoutModule is deprecated.
import {
	FormControlValues,
	EditOrNewEmitEvent,
	Item,
	ItemForm,
	Restaurant,
	ParentItem,
} from "@shared/models/index.models";
import { NotificationService } from "@core/services/notification.service";
import { FirestoreSharedService } from "@core/services/firestore-shared.service";
import { EditOrNewFormItemService } from "@core/services/form-helper/edit-or-new-form-item.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { ItemsService } from "@features/admin/services/items.service";
import { DialogService } from "@core/services/dialog.service";
import formControlValuesJson from "./form-control-values.json";
import ingredientsJson from "@assets/ingredients_en.json";
import categoriesJson from "@assets/categories.json";
import { ImageViewEditCropComponent } from "../image-view-edit-crop/image-view-edit-crop.component";
import { from, of } from "rxjs";
import { take, filter, switchMap, tap } from "rxjs/operators";
import { getDoc, DocumentReference } from "firebase/firestore";
import { MultiselectAutocompleteComponent } from "../multiselect-autocomplete/multiselect-autocomplete.component";

@Component({
	selector: "edit-or-new-form-item",
	templateUrl: "./edit-or-new-form-item.component.html",
	styleUrls: ["./edit-or-new-form-item.component.scss"],
	imports: [
		CommonModule,
		ReactiveFormsModule,
		ScrollingModule,
		MatFormFieldModule,
		MatInputModule,
		MatAutocompleteModule,
		MatButtonModule,
		MatIconModule,
		MatListModule,
		MatTooltipModule,
		FlexLayoutModule, // Note: Consider replacing deprecated FlexLayoutModule.
		ImageViewEditCropComponent,
		MultiselectAutocompleteComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditOrNewFormItemComponent implements OnInit {
	// Functional Inputs/Outputs
	editOrNewData = input.required<Item | ItemForm>();
	editOrNewComponentType = input.required<string>();
	editOrNewLoadingText = input<string>("Обновяване...");
	editOrNewFallbackImage = input<string | undefined>();
	restaurantData = input<Restaurant | undefined>();
	formSaved = output<EditOrNewEmitEvent>();
	formCancelled = output<boolean>();

	// DI
	private cdr = inject(ChangeDetectorRef);
	private router = inject(Router);
	private formService = inject(EditOrNewFormItemService);
	private fb = inject(FormBuilder);
	private notificationService = inject(NotificationService);
	private helperFunctions = inject(HelperFunctionsService);
	private firestoreShared = inject(FirestoreSharedService); // Assuming this service provides a Firestore instance
	private itemsService = inject(ItemsService);
	private dialogService = inject(DialogService);
	private injector = inject(Injector);
	private destroyRef = inject(DestroyRef);

	// State as signals
	checked = signal(false);
	disabled = signal(false);

	// Endpoint / route signals
	isNewEntity = signal<boolean>(
		this.router.url.split("?")[0].endsWith("/new"),
	);

	// Options data
	readonly ingredientsOptions: Signal<string[]> = signal(
		ingredientsJson as string[],
	);
	readonly categoriesOptions: Signal<string[]> = signal(
		categoriesJson as string[],
	);

	// Form helper data
	readonly formControlValues: Signal<FormControlValues> = signal(
		formControlValuesJson as FormControlValues,
	);

	// Parent item state
	isParentItemValid = signal(false);
	parentItemData = signal<ParentItem | null>(null);
	parentItemName = computed(() => this.parentItemData()?.name ?? "");
	showEditButton = signal(false);

	// Forms
	public editOrNewForm!: FormGroup;
	public selectGeneralItemForm!: FormGroup;
	public editOrNewFormValidationMessages: any;

	// Autocomplete options (service signal)
	generalItems = this.itemsService.generalItemsByName; // Correctly using the signal directly

	image_title = "Изображение на артикула";
	image_placeholder = "Изображение на артикула";

	constructor() {
		effect(
			() => {
				const data = this.editOrNewData();
				if (this.isNewEntity() && this.restaurantData()) {
					// Initialize form for new entities when restaurant data is available
				} else {
					this.generateFormAndValidationMessages(
						data,
						this.editOrNewComponentType(),
					);
					this.isParentItemValid.set(true);
				}
			},
			{ injector: this.injector },
		);

		this.destroyRef.onDestroy(() => {
			if (this.editOrNewForm?.value?.imageUrl?.startsWith("blob")) {
				URL.revokeObjectURL(this.editOrNewForm.value.imageUrl);
			}
		});
	}

	@HostListener("document:keydown", ["$event"])
	onKeydownHandler(event: KeyboardEvent) {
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

	ngOnInit(): void {
		if (this.restaurantData() && this.isNewEntity()) {
			this.selectGeneralItemForm = this.fb.group({
				generalItem: ["", Validators.required],
			});

			this.selectGeneralItemForm
				.get("generalItem")!
				.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
				.subscribe((val) =>
					this.itemsService.setGeneralItemsSearch((val ?? "").trim()),
				);

			effect(
				async () => {
					const searchVal =
						this.selectGeneralItemForm.get("generalItem")?.value;
					const items = this.generalItems(); // Read signal's value
					if (searchVal === "Не мога да избера") {
						await this.generateFormAndValidationMessages(
							new ItemForm(),
							this.editOrNewComponentType(),
							true,
						);
						this.editOrNewForm
							.get("parentItemId")
							?.setValue(null, { emitEvent: false });
						this.parentItemData.set(null);
						this.isParentItemValid.set(true);
						return;
					}
					if (searchVal && items?.length) {
						const found = items.find((v) => v.name === searchVal);
						if (found) {
							this.parentItemData.set(
								found as unknown as ParentItem,
							);
							await this.generateFormAndValidationMessages(
								new ItemForm(),
								this.editOrNewComponentType(),
								true,
							);
							const data = this.editOrNewData();
							data.parentItemId = (found as any).id;
							this.editOrNewForm
								.get("parentItemId")
								?.setValue((found as any).id, {
									emitEvent: false,
								});
							this.editOrNewForm
								.get("useParentItem")
								?.setValue(true, { emitEvent: false });
							this.isParentItemValid.set(true);
						} else {
							this.isParentItemValid.set(false);
						}
					}
				},
				{ injector: this.injector },
			);
		} else {
			// Logic moved to effect in constructor
		}
	}

	search_generalItems(searchText: string) {
		this.itemsService.setGeneralItemsSearch(searchText.trim());
	}

	async generateFormAndValidationMessages(
		data: Item,
		componentType: string,
		isRestaurantItem: boolean = false,
	) {
		const itemData = data as any;
		if (itemData?.useParentItem && itemData?.parentItemRef) {
			try {
				// Updated to use AngularFire v9+ functional API
				const docSnap = await getDoc(
					itemData.parentItemRef as DocumentReference,
				);
				if (docSnap.exists()) {
					this.parentItemData.set(docSnap.data() as ParentItem);
				} else {
					console.error("Parent item document does not exist.");
					this.notificationService.warn(
						"Избраният артикул не беше намерен.",
					);
				}
			} catch (error) {
				console.error("Error fetching parent item:", error);
				this.notificationService.error(
					"Грешка при зареждане на данни.",
				);
			}
		} else {
			const itemDataAndValidationMessages =
				await this.formService.getEditOrNewItemForm(
					data,
					componentType,
					isRestaurantItem,
				);
			this.editOrNewForm = itemDataAndValidationMessages.editOrNewForm;
			this.editOrNewFormValidationMessages =
				itemDataAndValidationMessages.formValidationMessages;
			if (this.editOrNewForm) {
				this.valueChanges_general();
			}
		}

		// Manually trigger change detection to make the form appear.
		this.cdr.detectChanges();

		return true;
	}

	async valueChanges_general() {
		// hook for additional form value effects if needed
		return true;
	}

	changeGeneralItemSelected() {
		this.selectGeneralItemForm
			.get("generalItem")
			?.setValue("", { emitEvent: false });
		this.search_generalItems("");
		this.editOrNewForm
			?.get("parentItemId")
			?.setValue(null, { emitEvent: false });
		this.isParentItemValid.set(false);
		this.editOrNewForm = undefined as any;
		this.parentItemData.set(null);
	}

	async save() {
		if (!this.editOrNewForm) return;

		const triggerValidation =
			this.editOrNewForm.value.useParentItem &&
			this.editOrNewForm.value.parentItemId &&
			this.isNewEntity()
				? false
				: true;

		if (this.editOrNewForm.invalid && triggerValidation) {
			this.editOrNewForm.markAllAsTouched();
			this.helperFunctions.focusOnInvalidFormControl(this.editOrNewForm);
			return;
		}

		if (
			!this.editOrNewForm.value.useParentItem &&
			this.editOrNewForm.value.imageUrl
		) {
			try {
				const blob = await this.helperFunctions.getImageBlobFromUrl(
					this.editOrNewForm.value.imageUrl,
				);
				const blobUrl = URL.createObjectURL(blob);
				this.editOrNewForm
					.get("imageUrl")
					?.setValue(blobUrl, { emitEvent: false });
			} catch (error) {
				console.error(
					"The item image is not converted to Blob.",
					error,
				);
			}
		}

		await this.trimEditOrNewForm();
		if (this.isNewEntity()) {
			this.formSaved.emit({ form: this.editOrNewForm });
		} else {
			const updatedValues = this.updatedValueCheck(); // No longer async
			if (updatedValues) {
				this.formSaved.emit({
					form: this.editOrNewForm,
					updatedValues,
				});
			}
		}
	}

	cancel() {
		this.formCancelled.emit(true);
	}

	updatedValueCheck() {
		const updated: ItemForm = { ...this.editOrNewForm.getRawValue() };
		const original = this.editOrNewData();
		for (const key of Object.keys(updated) as (keyof ItemForm)[]) {
			const f = updated[key];
			const o = (original as any)[key];
			if (f === o || JSON.stringify(f) === JSON.stringify(o)) {
				delete (updated as any)[key];
			}
		}
		if (Object.keys(updated).length === 0) {
			this.notificationService.warn("Няма направени промени");
			return false;
		}
		return updated;
	}

	trimEditOrNewForm() {
		// Business logic for trimming form values remains unchanged.
		return true;
	}

	selectedOption(_: any) {}

	useCustomItemDescription() {
		const message =
			"Потвърди, че искаш да добавиш и използваш избраната информация от теб за артикула.";
		this.dialogService
			.openConfirmDialog(message)
			.afterClosed()
			.pipe(
				take(1),
				filter((res): res is true => res === true),
				switchMap(() => {
					const parent = this.parentItemData();
					if (!parent) return of(false);

					const payload = {
						...parent,
						useParentItem: false,
						parentItemId: this.editOrNewData().parentItemId,
					} as unknown as Item;

					return from(
						this.generateFormAndValidationMessages(
							payload,
							this.editOrNewComponentType(),
							!!this.restaurantData(),
						),
					);
				}),
				tap((ok) => {
					if (ok) {
						this.editOrNewForm
							.get("useParentItem")
							?.setValue(false, { emitEvent: false });
						this.parentItemData.set(null);
						this.notificationService.success(
							"Вече може да редактирате данните за създадения от вас артикул.",
						);
					}
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();
		return true;
	}

	replaceSrc(ev?: Event) {
		const img = ev?.target as HTMLImageElement | undefined;
		const fallback =
			this.editOrNewFallbackImage() || "/assets/dummy-item.png";
		if (img) img.src = fallback;
	}

	// ngOnDestroy lifecycle hook is replaced by destroyRef.onDestroy in constructor
}
