import {
	Component,
	ViewChild,
	inject,
	afterRenderEffect,
	input,
	DestroyRef,
	ChangeDetectionStrategy,
	output,
	computed,
	Signal,
	signal,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormBuilder, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router } from "@angular/router";

import { MatAccordion, MatExpansionModule } from "@angular/material/expansion";
import { MatTableDataSource } from "@angular/material/table";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatSelectModule } from "@angular/material/select";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatInputModule } from "@angular/material/input";
import { MatIconModule } from "@angular/material/icon";
import { MatButtonModule } from "@angular/material/button";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatNativeDateModule } from "@angular/material/core";
import { ScrollingModule } from "@angular/cdk/scrolling";

import {
	Columns,
	Country,
	FilterObject,
	FilterOperation,
	FilterValue,
	KeyAndValue,
	Place,
	ValueAndText,
} from "@shared/models/index.models";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import countriesJson from "@assets/countries.json";
import placesJson from "@assets/places.json";
import statusesJson from "@assets/statuses.json";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FlexLayoutModule } from "@ngbracket/ngx-layout";

type ColumnsInput =
	| ReadonlyArray<Columns | string>
	| (Columns | string)[]
	| Record<string, Columns | string>;

@Component({
	selector: "app-filter-shared",
	templateUrl: "./filter.component.html",
	styleUrls: ["./filter.component.scss"],
	imports: [
		CommonModule,
		ReactiveFormsModule,
		MatExpansionModule,
		MatFormFieldModule,
		MatSelectModule,
		MatAutocompleteModule,
		MatInputModule,
		MatIconModule,
		MatButtonModule,
		MatDatepickerModule,
		MatNativeDateModule,
		ScrollingModule,
		FlexLayoutModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FilterComponent {
	constructor(
		private router: Router,
		private formBuilder: FormBuilder,
		public helperFunctions: HelperFunctionsService,
	) {
		this.filterForm = this.formBuilder.group({
			filterColumn: [""],
			filterOperation: [""],
			filterValue: [""],
		});

		this.formActions();

		afterRenderEffect(() => {
			// Compute filterable columns from the normalized array
			const cols = this.normalizedColumns();
			this.filterPanelAppliedFilter = false;

			const direct = this.directFilter();
			if (
				!this.appliedInitialDirectFilter &&
				direct &&
				Object.keys(direct).length > 0
			) {
				this.filterForm.get("filterColumn")?.setValue(direct.key);
				this.filterForm.get("filterValue")?.setValue(direct.value);
				this.filterForm.get("filterOperation")?.setValue("equal");

				const filterColumnName = cols
					.filter((column) => column.field === direct.key)
					.map((column) => column.header);

				this.filterPanelDescriptionMessage = `Филтър по колона "${filterColumnName}" търсейки точно попадение "${direct.value}"`;
				this.filterPanelAppliedFilter = true;

				this.appliedInitialDirectFilter = true;
			}
		});
	}

	private destroyRef = inject(DestroyRef);
	private appliedInitialDirectFilter = false;

	isAdminEndpoint: boolean = this.router.url.startsWith("/admin/");

	readonly statuses: Signal<ValueAndText[]> = signal(
		statusesJson as ValueAndText[],
	);

	readonly countries: Signal<Country[]> = signal(countriesJson as Country[]);

	country_options: Country[] = [];

	readonly places: Signal<Place[]> = signal(placesJson as Place[]);

	place_options: Place[] = [];
	place_scroll_height!: string;

	filterPanelAppliedFilter = false;
	filterObject!: FilterObject;

	moreResultsToFetch: boolean = true;

	filterPanelDescriptionMessage: string = "Няма приложен филтър";

	// Inputs
	componentType = input.required<string>();
	// Accept columns as many shapes; normalize below
	columns = input<ColumnsInput>([]);
	dataSource = input.required<MatTableDataSource<any>>();
	newEntityText = input<string>();
	directFilter = input<KeyAndValue>();

	filterForm!: FormGroup;

	filterPanelOpened: boolean = false;

	// Normalization: ensure we always deal with Columns[]
	normalizedColumns = computed<Columns[]>(() => {
		const raw = this.columns();
		let list: (Columns | string)[] = [];

		if (Array.isArray(raw)) {
			list = raw;
		} else if (raw && typeof raw === "object") {
			list = Object.values(raw);
		}

		const seen = new Set<string>();
		const result: Columns[] = [];
		for (const item of list) {
			let col: Columns | null = null;

			if (typeof item === "string") {
				const f = item.trim();
				if (f) {
					col = {
						field: f,
						header: item,
						sort: true,
						hidden: false,
						// Provide default "filter" flag so it can appear in the filter list if needed
						filter: true,
					} as unknown as Columns;
				}
			} else if (
				item &&
				typeof item === "object" &&
				typeof item.field === "string"
			) {
				const f = item.field.trim();
				if (f) {
					col = { ...item, field: f } as Columns;
					// Ensure header exists for UI
					if (!("header" in col) || !col.header)
						col.header = f as any;
				}
			}

			if (!col) continue;
			if (seen.has(col.field)) continue;
			seen.add(col.field);
			result.push(col);
		}
		return result;
	});

	// Only columns intended to be filterable
	filterableColumns = computed<Columns[]>(() =>
		this.normalizedColumns().filter(
			(c) => !c.hidden && (c as any).filter !== false,
		),
	);

	filterOperations = [
		{ id: "equal", value: "Точно попадение" },
		{ id: "startsWith", value: "Започва със" },
	];

	filterOperationsDate = [
		{ id: "before", value: "Преди дата" },
		{ id: "after", value: "След дата" },
		{ id: "on", value: "На дата" },
	];

	genders: ValueAndText[] = [
		{ value: "male", text: "Мъж" },
		{ value: "female", text: "Жена" },
	];

	useParentItemOptions: ValueAndText[] = [
		{ value: true, text: "Няма" },
		{ value: false, text: "Има" },
	];

	roles: ValueAndText[] = [
		{ value: "owner", text: "Собственик" },
		{ value: "admin", text: "Администратор" },
		{ value: "operator", text: "Оператор" },
		{ value: "waiter", text: "Сервитьор" },
	];

	filterColumn_previous = "";

	refreshOnDemand = output<void>();
	newEntity = output<void>();
	filterPanelState = output<boolean>();

	@ViewChild(MatAccordion) accordion!: MatAccordion;

	filterColumnValueChange_actions(filterColumn: string) {
		if (
			filterColumn === "status" ||
			filterColumn === "gender" ||
			filterColumn === "useParentItem" ||
			filterColumn === "role"
		) {
			this.filterForm.get("filterValue")?.enable();
			this.filterForm.get("filterOperation")?.reset("");
			this.filterForm.get("filterValue")?.reset("");
			this.filterPanelDescriptionMessage = "Няма приложен филтър";
		} else {
			if (
				this.filterColumn_previous === "status" ||
				this.filterColumn_previous === "gender" ||
				this.filterColumn_previous === "useParentItem" ||
				this.filterColumn_previous === "role"
			) {
				this.filterForm.get("filterValue")?.reset("");
				this.filterForm.get("filterValue")?.disable();
				this.filterForm.get("filterOperation")?.reset("");
				this.filterForm.get("filterOperation")?.disable();
			}

			if (["updatedAt", "createdAt"].includes(filterColumn)) {
				if (
					!["updatedAt", "createdAt"].includes(
						this.filterColumn_previous,
					)
				) {
					this.filterForm.get("filterValue")?.disable();
					this.filterForm.get("filterOperation")?.reset("");
					this.filterForm.get("filterValue")?.reset("");
					this.filterPanelDescriptionMessage = "Няма приложен филтър";
				}
			} else {
				if (
					["updatedAt", "createdAt"].includes(
						this.filterColumn_previous,
					)
				) {
					this.filterForm.get("filterValue")?.disable();
					this.filterForm.get("filterOperation")?.reset("");
					this.filterForm.get("filterValue")?.reset("");
					this.filterPanelDescriptionMessage = "Няма приложен филтър";
				}
			}

			this.filterForm.get("filterOperation")?.enable();
		}
		this.filterColumn_previous = filterColumn;
	}

	filterOperationValueChange_actions(filterOperation: FilterOperation) {
		if (filterOperation) {
			this.filterForm.get("filterValue")?.enable();
		}
	}

	filterValueValueChange_actions(filterValue: string) {
		const filterColumn = this.filterForm.value.filterColumn;

		if (filterColumn === "country") {
			this.countryValueChange_actions(filterValue);
		} else if (filterColumn === "placeDistrictMunicipality") {
			this.placeDistrictMunicipalityValueChange_actions(filterValue);
		}
	}

	countryValueChange_actions(country: string) {
		this.country_options = country
			? this.countries().filter(
					(val) =>
						val.nationality_long_bg
							.toLowerCase()
							.includes(country.toLowerCase()) ||
						val.nationality_long_en
							.toLowerCase()
							.includes(country.toLowerCase()) ||
						val.iso_alpha2
							.toLowerCase()
							.includes(country.toLowerCase()) ||
						val.iso_alpha3
							?.toLowerCase()
							.includes(country.toLowerCase()),
				)
			: this.countries();
	}

	placeDistrictMunicipalityValueChange_actions(place: string) {
		this.place_options = place
			? this.places().filter((val) =>
					val.placeDistrictMunicipality
						.toLowerCase()
						.includes(place.toLowerCase()),
				)
			: this.places();

		if (this.place_options.length < 4) {
			this.place_scroll_height = this.place_options.length * 50 + "px";
		} else {
			this.place_scroll_height = "200px";
		}
	}

	formActions() {
		this.filterForm.get("filterOperation")?.disable();
		this.filterForm.get("filterValue")?.disable();

		this.filterForm
			.get("filterColumn")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((value) => this.filterColumnValueChange_actions(value));

		this.filterForm
			.get("filterOperation")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((value) =>
				this.filterOperationValueChange_actions(value),
			);

		this.filterForm
			.get("filterValue")!
			.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((value) => this.filterValueValueChange_actions(value));
	}

	applyFilter(
		filterValueEvent: any,
		elementId: string,
		filterColumn: string = "",
	) {
		const filterObject: FilterObject = { ...this.filterForm.value };

		if (elementId === "filterColumn") {
			filterObject.filterColumn = filterValueEvent as unknown as string;
		}
		if (elementId === "filterOperation") {
			filterObject.filterOperation = filterValueEvent as FilterOperation;
		}
		if (filterColumn === "createdAt" || filterColumn === "updatedAt") {
			filterObject.filterValue = filterValueEvent.value;
		}
		if (filterColumn === "status") {
			filterObject.filterValue = filterValueEvent;
			filterObject.filterOperation = "equal";
		}
		if (filterColumn === "gender") {
			filterObject.filterValue = filterValueEvent;
			filterObject.filterOperation = "equal";
		}
		if (filterColumn === "useParentItem") {
			filterObject.filterValue = filterValueEvent;
			filterObject.filterOperation = "equal";
		}
		if (filterColumn === "role") {
			filterObject.filterValue = filterValueEvent;
			filterObject.filterOperation = "equal";
		}

		if (
			filterObject.filterColumn &&
			filterObject.filterOperation &&
			(filterObject.filterValue ||
				typeof filterObject.filterValue === "boolean")
		) {
			const cols = this.normalizedColumns();
			const filterColumnName = cols
				.filter((column) => column.field === filterObject.filterColumn)
				.map((column) => column.header);

			let filterValue: FilterValue = filterObject.filterValue;
			if (
				filterColumn === "createdAt" ||
				filterColumn === "updatedAt" ||
				typeof filterObject.filterValue === "object"
			) {
				filterValue = new Date(
					filterObject.filterValue as Date,
				).toLocaleString("bg", {
					year: "numeric",
					month: "numeric",
					day: "numeric",
				}) as FilterValue;
			}

			if (filterColumn === "status") {
				filterValue =
					this.helperFunctions.constructStatusText(filterValue);
			}

			if (filterColumn === "gender") {
				filterValue = this.genders
					.filter((gender) => gender.value === filterValue)
					.map((gender) => gender.text)
					.toString();
			}

			if (filterColumn === "useParentItem") {
				filterValue = this.useParentItemOptions
					.filter(
						(useParentItemOption) =>
							useParentItemOption.value === filterValue,
					)
					.map((useParentItemOption) => useParentItemOption.text)
					.toString();
			}

			if (filterColumn === "role") {
				filterValue = this.roles
					.filter((role) => role.value === filterValue)
					.map((role) => role.text)
					.toString();
			}

			let filterTypeofMatch = "";
			switch (filterObject.filterOperation) {
				case "startsWith":
					filterTypeofMatch = "да започва със";
					break;
				case "equal":
					filterTypeofMatch = "точно попадение";
					break;
				case "on":
					filterTypeofMatch = "на дата";
					break;
				case "before":
					filterTypeofMatch = "преди дата";
					break;
				case "after":
					filterTypeofMatch = "след дата";
					break;
				default:
					filterTypeofMatch = "";
			}

			this.filterPanelDescriptionMessage = `Филтър по колона "${filterColumnName}" търсейки ${filterTypeofMatch} "${filterValue}"`;
			this.filterPanelAppliedFilter = true;
		} else {
			this.filterPanelDescriptionMessage = "Няма приложен филтър";
			this.filterPanelAppliedFilter = false;
			const ds = this.dataSource();
			if (ds) {
				ds.filter = "";
			}
		}
	}

	refreshButton() {
		this.refreshOnDemand.emit();
	}

	submitFilter() {
		this.refreshButton();
		this.filterPanelOpened = false;
		this.filterPanelState.emit(this.filterPanelOpened);
	}

	newEntityButton() {
		this.newEntity.emit();
	}

	clearFilter() {
		this.filterForm.reset();
		this.filterForm.get("filterValue")?.disable();
		this.filterForm.get("filterOperation")?.disable();
		this.filterPanelDescriptionMessage = "Няма приложен филтър";
		this.filterPanelOpened = false;
		this.filterPanelState.emit(this.filterPanelOpened);
	}

	verifyIfFilterIsApplied() {
		if (
			this.filterPanelOpened &&
			(typeof this.filterForm.value.filterValue === "boolean" ||
				this.filterForm.value.filterValue) &&
			this.filterForm.value.filterValue.toString() !== ""
		) {
			return true;
		} else {
			return false;
		}
	}
}
