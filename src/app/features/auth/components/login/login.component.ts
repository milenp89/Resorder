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
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AuthService } from "@core/services/auth.service";

// --- Import Angular Material Modules ---
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatDividerModule } from "@angular/material/divider";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner"; // For loading spinner

@Component({
	selector: "app-login",
	templateUrl: "./login.component.html",
	styleUrls: ["./login.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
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
		MatDividerModule,
		MatProgressSpinnerModule,
	],
})
export class LoginComponent implements OnInit {
	// --- Dependencies ---
	private fb = inject(FormBuilder);
	private route = inject(ActivatedRoute);
	private router = inject(Router);
	private authService = inject(AuthService);

	// --- Properties ---
	form!: FormGroup;
	loginInvalid = false;
	isSubmitting = false;
	returnUrl: string = "";
	hide = true; // For password visibility

	// --- Lifecycle Hooks ---
	ngOnInit(): void {
		const email = this.route.snapshot.queryParamMap.get("email") || "";
		this.returnUrl =
			this.route.snapshot.queryParams["returnUrl"] || "/profile";

		this.form = this.fb.group({
			email: [email, [Validators.required, Validators.email]],
			password: ["", Validators.required],
		});

		if (email) {
			// Use a small delay to ensure the view is ready
			setTimeout(() => document.getElementById("password")?.focus(), 0);
		}
	}

	// --- Public Methods ---
	async onSubmitLogin(): Promise<void> {
		this.loginInvalid = false;
		if (this.form.invalid) {
			this.form.markAllAsTouched();
			return;
		}

		this.isSubmitting = true;
		try {
			const { email, password } = this.form.value;
			await this.authService.SignIn(email, password);
			await this.router.navigateByUrl(this.returnUrl);
		} catch (err) {
			this.loginInvalid = true;
			console.error("Login failed:", err);
		} finally {
			this.isSubmitting = false;
		}
	}

	async onGoogleLogin(): Promise<void> {
		this.isSubmitting = true;
		try {
			const urlToReturn = await this.authService.GoogleAuth(
				this.returnUrl,
			);
			this.router.navigateByUrl(urlToReturn);
		} catch (error) {
			console.error("Google Login Failed", error);
			this.isSubmitting = false;
		}
	}

	// --- Getters for easier template access ---
	get email() {
		return this.form.get("email");
	}

	get password() {
		return this.form.get("password");
	}
}
