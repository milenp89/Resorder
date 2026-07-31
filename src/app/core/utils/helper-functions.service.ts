import { inject, Injectable, signal, Signal } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { firstValueFrom } from "rxjs";
import { FormControl, FormGroup } from "@angular/forms";
import { Timestamp } from "@angular/fire/firestore";
import { Router } from "@angular/router";

import {
	EditOrNew,
	FilterValue,
	PlaceShort,
	UserForm,
	ValueAndText,
} from "@shared/models/index.models";

import statusesJson from "@assets/statuses.json";

@Injectable({
	providedIn: "root",
})
export class HelperFunctionsService {
	constructor() {}
	private readonly http = inject(HttpClient);
	private readonly router = inject(Router);

	async getImageBlobFromUrl(url: string): Promise<Blob> {
		// Use firstValueFrom to avoid manual subscribe and Promise wrapping
		return await firstValueFrom(
			this.http.get(url, { responseType: "blob" }),
		);
	}

	convertFirestoreTimestampToDateAndTime(timestamp: number): string {
		const date = new Date(timestamp * 1000);
		return date.toLocaleString("bg", {
			year: "numeric",
			month: "numeric",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
	}

	convertDateToFirestoreTimestamp(date: string | Date): Timestamp {
		const d = typeof date === "string" ? new Date(date) : date;
		return Timestamp.fromDate(d);
	}

	constructPlace(element: PlaceShort | UserForm | EditOrNew): string {
		const place =
			element.place && element.district && element.municipality
				? `${element.place} (${element.district}${element.district !== element.municipality ? ` | ${element.municipality}` : ""})`
				: "";
		return place;
	}

	disableOrEnableButton(buttonId: string, status: boolean): void {
		const btn = document.getElementById(
			buttonId,
		) as HTMLButtonElement | null;
		if (btn) {
			btn.disabled = status;
		}
	}

	focusOnInvalidFormControl(form: FormGroup): void {
		for (const key of Object.keys(form.controls)) {
			if (form.controls[key].invalid) {
				const invalidControl = document.querySelector<HTMLInputElement>(
					`#formControl-${key}`,
				);
				if (invalidControl) {
					invalidControl.focus();
				}
				break;
			}
		}
	}

	focusOnSpecificFormControl(formControl: string): void {
		const controlEl = document.querySelector<HTMLInputElement>(
			`#formControl-${formControl}`,
		);
		if (controlEl) {
			controlEl.focus();
		}
	}

	constructStatusText(statusValue: FilterValue): string {
		const statuses: Signal<ValueAndText[]> = signal(
			statusesJson as ValueAndText[],
		);

		return statuses()
			.filter((status) => status.value === statusValue)
			.map((status) => status.text)
			.toString();
	}

	getControlName(control: FormControl): string {
		let controlName!: string;
		const parent = control.parent;

		if (parent instanceof FormGroup) {
			Object.keys(parent.controls).forEach((name) => {
				if (control === parent.controls[name]) {
					controlName = name;
				}
			});
		}

		return controlName;
	}

	navigateBackSegments(levels: number) {
		const baseUrl = this.router.url.split("?")[0];
		const segments = baseUrl.split("/").filter((s) => s.length > 0);
		const newSegments = segments.slice(
			0,
			Math.max(0, segments.length - levels),
		);
		const newUrl = "/" + newSegments.join("/");
		this.router.navigateByUrl(newUrl);
	}

	public getChangedFields(original: any, current: any): any {
		const changes = (orig: any, curr: any) => {
			return Object.keys(curr).reduce((acc, key) => {
			const originalValue = orig ? orig[key] : undefined;
			const currentValue = curr[key];

			// Check if the property is a nested object (and not an array or null)
			if (this.isObject(currentValue)) {
				const nestedChanges = changes(originalValue || {}, currentValue);
				// If there are changes in the nested object, add them to the accumulator
				if (Object.keys(nestedChanges).length > 0) {
				(acc as any)[key] = nestedChanges;
				}
			} else if (originalValue !== currentValue) {
				// If it's a primitive value and it has changed, add it
				(acc as any)[key] = currentValue;
			}
			return acc;
			}, {} as any);
		};
		return changes(original, current);
		}

		private isObject(value: any): boolean {
		return value !== null && typeof value === 'object' && !Array.isArray(value);
	}

}
