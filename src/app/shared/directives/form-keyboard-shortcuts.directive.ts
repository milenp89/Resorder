// src/app/shared/directives/form-keyboard-shortcuts.directive.ts

import { Directive, HostListener, Output, EventEmitter, inject, ElementRef } from "@angular/core";
import { NgForm } from "@angular/forms";

@Directive({
	selector: "[appFormKeyboardShortcuts]",
	standalone: true,
})
export class FormKeyboardShortcutsDirective {
	@Output() save = new EventEmitter<void>();
	@Output() cancel = new EventEmitter<void>();

	// Inject the form element itself
	private readonly el = inject(ElementRef);

	@HostListener("document:keydown.escape", ["$event"])
	onEscapeKey(event: KeyboardEvent) {
		// Only trigger if a modal is not open
		if (document.getElementsByTagName("mat-dialog-container").length === 0) {
			this.cancel.emit();
		}
	}

	@HostListener("keydown.enter", ["$event"])
	onEnterKey(event: KeyboardEvent) {
		const activeEl = document.activeElement as HTMLElement;

		// Do not trigger save if the user is interacting with buttons, autocomplete, or textareas
		if (
			activeEl.nodeName === "BUTTON" ||
			activeEl.getAttribute("role") === "option" ||
			activeEl.nodeName === "TEXTAREA"
		) {
			return;
		}

		// Prevent the default browser action (which might be a submit)
		event.preventDefault();

		// Check if the host form of this directive is valid before emitting save
		const form = this.el.nativeElement as HTMLFormElement;
		// A bit of a trick: check validity through Angular's CSS classes
		if (form.classList.contains("ng-valid")) {
			this.save.emit();
		}
	}
}
