import {
	Component,
	ChangeDetectionStrategy,
	input,
	output,
	inject,
	effect,
	computed,
	signal,
	DestroyRef,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { Router } from "@angular/router";
import { FormControl } from "@angular/forms";
import { DialogService } from "@core/services/dialog.service";
import { HelperFunctionsService } from "@core/utils/helper-functions.service";
import { filter, take, tap, switchMap, startWith } from "rxjs/operators";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { of } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";

@Component({
	selector: "app-image-view-edit-crop",
	templateUrl: "./image-view-edit-crop.component.html",
	styleUrls: ["./image-view-edit-crop.component.scss"],
	imports: [CommonModule],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImageViewEditCropComponent {
	private readonly router = inject(Router);
	private readonly dialogService = inject(DialogService);
	private readonly helperFunctions = inject(HelperFunctionsService);
	private readonly destroyRef = inject(DestroyRef);

	// Derived from the current URL; evaluates once (router.url is not reactive)
	isNewEntity = signal(this.router.url.split("?")[0].endsWith("/new"));

	// Signal-based local state
	imageUrl = signal<string>("");

	// Signal-based inputs
	control = input.required<FormControl>();
	placeholder = input<string>("Select Image");
	title = input<string>("Select Image");
	fallbackImage = input<string>("");
	providerPhotoURL = input<string>("");

	// Modern output API
	optionSelected = output<FormControl>();

	// Computed control name from the input FormControl signal
	controlName = computed(() => {
		const c = this.control();
		return c ? this.helperFunctions.getControlName(c) : "";
	});

	// Bridge the FormControl value changes into a signal so local state stays in sync
	private readonly controlValueSig = toSignal(
		toObservable(this.control).pipe(
			switchMap((c) =>
				c ? c.valueChanges.pipe(startWith(c.value)) : of<string>(""),
			),
		),
		{ initialValue: "" },
	);

	// Track previous blob URL to revoke it when imageUrl changes
	private prevBlobUrl: string | null = null;

	constructor() {
		// Keep imageUrl signal in sync with the FormControl’s current value
		effect(() => {
			const currentValue = this.controlValueSig() ?? "";
			this.imageUrl.set(currentValue);
		});

		// Revoke previous blob URL whenever imageUrl changes to a new value
		effect(() => {
			const currentUrl = this.imageUrl();
			const prev = this.prevBlobUrl;

			if (prev && prev !== currentUrl && prev.startsWith("blob:")) {
				try {
					URL.revokeObjectURL(prev);
				} catch {
					// No-op if revocation fails
				}
			}

			this.prevBlobUrl = currentUrl;
		});
	}

	cropAndSaveImage = (imageChangeEvent: Event) => {
		this.dialogService
			.openCropAndSaveImageDialog({ imageChangeEvent, rounded: true })
			.afterClosed()
			.pipe(
				take(1),
				// Narrow to Blob only; excludes null/undefined to satisfy subscribe typing
				filter(
					(imageBlob): imageBlob is Blob => imageBlob instanceof Blob,
				),
				tap((imageBlob) => {
					const newUrl = URL.createObjectURL(imageBlob);

					const c = this.control();
					if (c) {
						c.setValue(newUrl);
						this.optionSelected.emit(c);
					} else {
						// In case control isn't available, still reflect locally
						this.imageUrl.set(newUrl);
					}
				}),
				// IMPORTANT: pass DestroyRef explicitly since this is not an injection context
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe();
	};

	replaceSrc() {
		const fallback = this.fallbackImage() || "";
		const c = this.control();
		if (c) {
			c.setValue(fallback);
			this.optionSelected.emit(c);
		} else {
			this.imageUrl.set(fallback);
		}
	}

	ngOnDestroy() {
		const url = this.imageUrl();
		if (url?.startsWith("blob:")) {
			try {
				URL.revokeObjectURL(url);
			} catch {
				// No-op if revocation fails
			}
		}
	}
}
