import { Injectable, signal, Signal } from "@angular/core";
import { toObservable } from "@angular/core/rxjs-interop";
import { SharedData } from "@shared/models/sharedData.model";

@Injectable({
	providedIn: "root",
})
export class StateService {
	// Internal writable signal with initial value
	private readonly _sharedData = signal<SharedData>({
		matCardTitle: "",
		matCardSubTitle: "",
	});

	// Read-only signal for signal-based consumers
	readonly sharedDataSig: Signal<SharedData> = this._sharedData.asReadonly();

	// Backward-compatible observable for RxJS-based consumers
	readonly sharedData = toObservable(this._sharedData);

	constructor() {}

	setData(data: SharedData): void {
		this._sharedData.set(data);
	}
}
