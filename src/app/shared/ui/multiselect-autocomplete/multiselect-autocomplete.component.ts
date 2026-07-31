import { LiveAnnouncer } from "@angular/cdk/a11y";
import { COMMA } from "@angular/cdk/keycodes";
import {
	Component,
	EventEmitter,
	Input,
	OnInit,
	Output,
	inject,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Router } from "@angular/router";

import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { Observable, Subscription } from "rxjs";
import { map, startWith } from "rxjs/operators";
import { ItemData } from "@shared/models/index.models";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { CommonModule } from "@angular/common";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatChipsModule } from "@angular/material/chips";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { ScrollingModule } from "@angular/cdk/scrolling";
import { MatCheckboxModule } from "@angular/material/checkbox"; // You'll also need this for mat-checkbox

@Component({
	selector: "app-multiselect-autocomplete",
	templateUrl: "./multiselect-autocomplete.component.html",
	styleUrls: ["./multiselect-autocomplete.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatFormFieldModule,
		MatChipsModule,
		MatAutocompleteModule,
		MatIconModule,
		MatInputModule,
		ScrollingModule,
		MatCheckboxModule,
	],
})
export class MultiselectAutocompleteComponent implements OnInit {
	isNewEntity: boolean = this.router.url.split("?")[0].endsWith("/new"); // Check if the entity is New or is to be Updated

	@Input({ required: true }) control!: FormControl;
	@Input() validationMessages: any;
	@Input() label: string = "Select Data";
	@Input() placeholder: string = "Select Data";
	@Input() data: Array<string> = [];

	@Output() optionSelected = new EventEmitter();

	control_forFilter: FormControl = new FormControl<string>("");
	subscriptions: Subscription[] = [];

	rawData: Array<ItemData> = [];
	selectData: Array<ItemData> = [];
	filteredData!: Observable<Array<ItemData>>;
	filterString: string = "";
	separatorKeysCodes: number[] = [COMMA];
	announcer = inject(LiveAnnouncer);
	autoComplete_scroll_height: string = "200px";
	controlName!: string;
	//#region Help from the net:
	// https://dev.to/rfornal/angular-material-multi-select-autocomplete-kpg
	// https://github.com/bob-fornal/multi-select/blob/main/src/app/shared/multiselect-autocomplete/multiselect-autocomplete.component.ts
	// https://bob-fornal.github.io/multi-select/
	// https://material.angular.io/guide/mdc-migration#chips
	// https://stackoverflow.com/questions/74437274/mat-chip-list-is-not-a-known-element

	//#endregion

	constructor(
		private router: Router,
		private helperFunctions: HelperFunctionsService,
	) {}

	ngOnInit(): void {
		this.controlName = this.helperFunctions.getControlName(this.control);
		let controlValues: any[] = [];

		if (
			// !this.isNewEntity &&
			this.control.value &&
			this.control.value.length > 0
		) {
			controlValues = [...this.control.value[0]];
			if (controlValues.length > 0) {
				for (let i = 0; i < controlValues.length; i++) {
					const data: ItemData = {
						item: controlValues[i],
						selected: false, // Converted to true in the toggleSelection
					};
					this.toggleSelection(data);
				}
			}
		}

		this.filteredData = this.control_forFilter.valueChanges.pipe(
			startWith<string>(""),
			map((value) =>
				typeof value === "string" ? value : this.filterString,
			),
			map((valueToFilter) => this.filter(valueToFilter)),
		);

		// this.subscriptions.push(
		// 	this.control.valueChanges.subscribe((value) => {
		// 		let selectDataValues = this.selectData.map((val) => val.item);
		// 		this.control.setValue(selectDataValues, {
		// 			emitEvent: false,
		// 		});
		// 	}),
		// );

		this.data.forEach((item: string) => {
			this.rawData.push({
				item,
				selected: controlValues.includes(item),
			});
		});
	}

	ngAfterViewInit() {}

	filter = (filter: string): Array<ItemData> => {
		this.filterString = filter;
		if (filter.length > 0) {
			const optionsToRender = this.rawData.filter((option) => {
				return (
					option.item.toLowerCase().indexOf(filter.toLowerCase()) >= 0
				);
			});

			if (optionsToRender.length < 4) {
				this.autoComplete_scroll_height =
					optionsToRender.length * 50 + "px";
			} else {
				this.autoComplete_scroll_height = "200px";
			}
			return optionsToRender.sort((a, b) => sortItems(a, b));
		} else {
			this.autoComplete_scroll_height = "200px";
			return this.rawData.slice().sort((a, b) => sortItems(a, b));
		}

		function sortItems(a: ItemData, b: ItemData) {
			return (
				Number(b.selected) - Number(a.selected) ||
				a.item.localeCompare(b.item) // First sort for selected Items, then alphabetically
			);
		}
	};

	// displayFn = (): string => "";

	toggleSelection = (data: ItemData): void => {
		data.selected = !data.selected;
		if (data.selected === true) {
			this.selectData.push(data);
			this.announcer.announce(`Added ${data.item}`);
		} else {
			const itemIndex = this.selectData.findIndex(
				(value) => value.item === data.item,
			);
			const itemIndex_rawData = this.rawData.findIndex(
				(value) => value.item === data.item,
			);
			if (itemIndex >= 0) {
				this.selectData.splice(itemIndex, 1);
				// this.data.splice(itemIndex, 1);
				this.rawData[itemIndex_rawData].selected = false; // Change the selector of the checkbox to "false" when item removed from the list
				this.announcer.announce(`Removed ${data.item}`);
			}
		}
		const selectDataValues = this.selectData.map((val) => val.item);
		this.control.setValue(selectDataValues);
		//#region Clear search value
		// this.control_forFilter.setValue("");
		// let control_forFilter_HTMLInputElement = document.getElementById(
		// 	`formControl-${this.controlName}`,
		// ) as HTMLInputElement;
		// if (control_forFilter_HTMLInputElement) {
		// 	control_forFilter_HTMLInputElement.value = "";
		// 	control_forFilter_HTMLInputElement.focus();
		// }
		//#endregion

		this.optionSelected.emit(this.control);
	};

	removeChip = (data: ItemData): void => {
		this.toggleSelection(data);
	};

	// add(event: MatChipInputEvent): void {
	// 	const value = (event.value || "").trim();
	// 	// Add the item
	// 	if (value && this.data.includes(value)) {
	// 		this.selectData.push({ item: value, selected: true });
	// 	}

	// 	// Clear the input value
	// 	event.chipInput!.clear();

	// 	this.control.setValue(null);
	// }

	clearAllValues() {
		const itemsToClear = this.selectData.length;
		for (let indexOfItem = 0; indexOfItem < itemsToClear; indexOfItem++) {
			this.removeChip(this.selectData[0]);
		}
	}

	ngOnDestroy() {
		this.subscriptions.forEach((subscription) =>
			subscription.unsubscribe(),
		);
		if (this.optionSelected) {
			this.optionSelected.unsubscribe();
		}
	}
}
