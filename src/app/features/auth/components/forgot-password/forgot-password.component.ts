import {
	Component,
	inject,
	OnInit,
	ChangeDetectionStrategy,
} from "@angular/core";
import {
	FormBuilder,
	FormGroup,
	Validators,
	ReactiveFormsModule,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { AuthService } from "@core/services/auth.service";

// --- Import Angular Material Modules ---
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";

@Component({
	selector: "app-forgot-password",
	imports: [
		// --- Framework & Form Modules ---
		ReactiveFormsModule,
		RouterLink,
		// --- Angular Material Modules ---
		MatCardModule,
		MatFormFieldModule,
		MatInputModule,
		MatButtonModule,
		MatIconModule,
		MatProgressSpinnerModule,
	],
	templateUrl: "./forgot-password.component.html",
	changeDetection: ChangeDetectionStrategy.Eager,
	styleUrls: ["./forgot-password.component.scss"],
})
export class ForgotPasswordComponent implements OnInit {
	// --- Dependencies ---
	private fb = inject(FormBuilder);
	private authService = inject(AuthService);

	// --- Properties ---
	forgotPasswordForm!: FormGroup;
	isSubmitting = false;
	mailSent = false;

	// --- Lifecycle Hooks ---
	ngOnInit(): void {
		this.forgotPasswordForm = this.fb.group({
			email: ["", [Validators.required, Validators.email]],
		});
	}

	// --- Public Methods ---
	async onRequestReset(): Promise<void> {
		if (this.forgotPasswordForm.invalid) {
			this.forgotPasswordForm.markAllAsTouched();
			return;
		}

		this.isSubmitting = true;
		try {
			const email = this.forgotPasswordForm.value.email;
			await this.authService.ForgotPassword(email);
			this.mailSent = true; // Set flag to show success message
		} catch (error) {
			console.error("Password reset request failed", error);
			// Optionally, show a generic error message to the user
		} finally {
			this.isSubmitting = false;
		}
	}

	// --- Getters ---
	get email() {
		return this.forgotPasswordForm.get("email");
	}
}
