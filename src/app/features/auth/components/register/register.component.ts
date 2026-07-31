import {
	Component,
	inject,
	OnInit,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import {
	FormBuilder,
	FormGroup,
	Validators,
	ReactiveFormsModule,
} from "@angular/forms";

// --- Import Angular Material Modules ---
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatDividerModule } from "@angular/material/divider";
import { AuthService } from "@core/services/auth.service";

@Component({
	selector: "app-register",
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
	],
	templateUrl: "./register.component.html",
	changeDetection: ChangeDetectionStrategy.Eager,
	styleUrls: ["./register.component.scss"], // We will add styles here
})
export class RegisterComponent implements OnInit {
	// --- Dependencies ---
	private fb = inject(FormBuilder);
	private router = inject(Router);
	private authService = inject(AuthService);

	// --- Properties ---
	registerForm!: FormGroup;
	hide = true; // For password visibility toggle

	// --- Lifecycle Hooks ---
	ngOnInit(): void {
		this.initializeForm();
	}

	// --- Public Methods ---
	async onRegister(): Promise<void> {
		if (this.registerForm.invalid) {
			this.registerForm.markAllAsTouched();
			return;
		}
		try {
			const { email, password } = this.registerForm.value;
			await this.authService.SignUp(email, password);
			this.router.navigate(["/login"]);
		} catch (error) {
			console.error("Registration Failed", error);
			// In a real app, you would set a signal or property to show an error message in the template
		}
	}

	async onGoogleLogin(): Promise<void> {
		try {
			const urlToReturn = await this.authService.GoogleAuth("/home");
			this.router.navigateByUrl(urlToReturn);
		} catch (error) {
			console.error("Google Login Failed", error);
		}
	}

	// --- Private Methods ---
	private initializeForm(): void {
		this.registerForm = this.fb.group({
			email: ["", [Validators.required, Validators.email]],
			password: ["", [Validators.required, Validators.minLength(6)]],
		});
	}

	// --- Getters for easier template access ---
	get email() {
		return this.registerForm.get("email");
	}

	get password() {
		return this.registerForm.get("password");
	}
}
