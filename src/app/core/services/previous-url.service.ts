import { Injectable, inject, DestroyRef, signal, Signal } from "@angular/core";
import { Router, RoutesRecognized } from "@angular/router";
import { filter, pairwise } from "rxjs/operators";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

@Injectable({
	providedIn: "root",
})
export class PreviousRouteService {
	private readonly router = inject(Router);
	private readonly destroyRef = inject(DestroyRef);

	// Internal writable signal
	private readonly previousUrlSig = signal<string>("");

	// Public read-only signal for signal-based consumers
	readonly previousUrl: Signal<string> = this.previousUrlSig.asReadonly();

	constructor() {
		this.router.events
			.pipe(
				filter(
					(evt): evt is RoutesRecognized =>
						evt instanceof RoutesRecognized,
				),
				pairwise(),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe(([prev]) => {
				this.previousUrlSig.set(prev.urlAfterRedirects);
			});
	}

	public getPreviousUrl(): string {
		return this.previousUrl();
	}
}
