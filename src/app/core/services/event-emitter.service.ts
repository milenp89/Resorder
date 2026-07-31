import { Injectable, signal, Signal } from "@angular/core";
import { toObservable } from "@angular/core/rxjs-interop";
import { mapTo } from "rxjs/operators";

@Injectable({
	providedIn: "root",
})
export class EventEmitterService {
	// Signal-based event bus (internal writable)
	private readonly refreshServicesTick = signal<number>(0);

	// Public signal (read-only), for signal-based consumers
	readonly refreshServicesList: Signal<number> =
		this.refreshServicesTick.asReadonly();

	// Observable for RxJS-based consumers (emits void on each trigger)
	readonly refreshServicesList$ = toObservable(this.refreshServicesTick).pipe(
		mapTo(void 0),
	); // returns void

	// Backward-compatible alias for existing subscriptions
	readonly invokeFirstComponentFunction = this.refreshServicesList$;

	constructor() {}

	// New clear API to trigger a refresh
	triggerRefreshServicesList(): void {
		this.refreshServicesTick.update((v) => v + 1);
	}

	// Backward-compatible method name (delegates to the new API)
	subscribeTo_refreshServicesList(): void {
		this.triggerRefreshServicesList();
	}
}
