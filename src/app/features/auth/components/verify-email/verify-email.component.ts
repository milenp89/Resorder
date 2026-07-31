import {
	Component,
	OnInit,
	OnDestroy,
	ChangeDetectionStrategy,
	inject,
	signal,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { Auth, reload } from "@angular/fire/auth";
import { AuthService } from "@core/services/auth.service";
import { NotificationService } from "@core/services/notification.service";

// --- Import all necessary Angular Material Modules ---
import { MatCardModule } from "@angular/material/card";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";

@Component({
	selector: "app-verify-email",
	templateUrl: "./verify-email.component.html",
	styleUrls: ["./verify-email.component.scss"],
	imports: [
		RouterLink,
		MatCardModule,
		MatButtonModule,
		MatIconModule,
		MatProgressSpinnerModule,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
	// --- Dependencies ---
	public readonly authService = inject(AuthService);
	private readonly router = inject(Router);
	private readonly notificationService = inject(NotificationService);
	private readonly auth = inject(Auth);

	// --- State Signals ---
	isResending = signal(false);
	private isVerified = signal(false);
	private pollTimeoutId: ReturnType<typeof setTimeout> | null = null;

	// --- Lifecycle Hooks ---
	ngOnInit(): void {
		this.pollForVerification();
	}

	ngOnDestroy(): void {
		if (this.pollTimeoutId) {
			clearTimeout(this.pollTimeoutId);
		}
	}

	// --- Public Methods ---
	async onResendVerification(): Promise<void> {
		this.isResending.set(true);
		try {
			await this.authService.SendVerificationMail();
			this.notificationService.success(
				"Another verification email has been sent to your inbox.",
			);
		} catch (error) {
			this.notificationService.error(
				"Failed to send the email. Please try again in a moment.",
			);
			console.error("Resend Error:", error);
		} finally {
			this.isResending.set(false);
		}
	}

	// --- Private Business Logic ---
	private pollForVerification(): void {
		this.checkVerificationStatus();

		this.pollTimeoutId = setTimeout(() => {
			if (!this.isVerified()) {
				this.pollForVerification();
			}
		}, 10 * 1000); // 10 seconds
	}

	private async checkVerificationStatus(): Promise<void> {
		const currentUser = this.auth.currentUser;
		if (currentUser) {
			await reload(currentUser);

			if (currentUser.emailVerified) {
				this.isVerified.set(true);
				this.notificationService.success(
					`Email "${currentUser.email}" has been verified. You can now log in.`,
				);
				this.router.navigate(["/login"], {
					queryParams: { email: currentUser.email ?? undefined },
				});
			}
		}
		// No 'else' block. If there is no user, the template will simply
		// not show the email address, which is a graceful failure.
		// We do not navigate away or show an error.
	}
}
