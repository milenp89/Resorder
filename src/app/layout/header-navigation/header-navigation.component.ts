// header-navigation.component.ts
import {
	Component,
	Output,
	EventEmitter,
	ChangeDetectionStrategy,
	effect,
	Signal,
	signal,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { AuthService } from "@core/services/auth.service";
import { ProfilePersonalDetailsService } from "@features/profile/services/personal-details.service";
import { NavItem, User } from "@shared/models/index.models";
import HeaderNavigationItemsJson from "./header-navigation-items.json";
import {
  LayoutDirective,
  LayoutAlignDirective,
} from '@ngbracket/ngx-layout/flex';
import { MatToolbar } from "@angular/material/toolbar";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { ShowHideDirective } from "@ngbracket/ngx-layout/extended";
import { MatMenuTrigger } from "@angular/material/menu";
import { HeaderNavigationChildrenComponent } from "./children/children.component";

@Component({
	selector: "app-header-navigation",
	templateUrl: "./header-navigation.component.html",
	styleUrls: ["./header-navigation.component.scss"],
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		LayoutDirective,
		LayoutAlignDirective,
		MatToolbar,
		MatIconButton,
		MatIcon,
		ShowHideDirective,
		RouterLink,
		MatMenuTrigger,
		HeaderNavigationChildrenComponent,
	],
})
export class HeaderNavigationComponent {
	// Navigation items as a readonly signal
	readonly navItems: Signal<NavItem[]> = signal(
		HeaderNavigationItemsJson as NavItem[],
	);

	// Reactive profile data from Firestore/auth
	private readonly profileDataSig = signal<User | null>(null);

	// Template-bound fields
	profileData: User | null = null;
	profilePictureUrl: string = "/assets/dummy-user-profile-picture.png";

	@Output() public sidenavToggle = new EventEmitter<void>();

	constructor(
		private router: Router,
		private authService: AuthService,
		private profileService: ProfilePersonalDetailsService,
	) {
		// React to userId changes and subscribe/unsubscribe to live profile updates safely
		effect((onCleanup) => {
			const uid = this.authService.userId();
			let sub: { unsubscribe: () => void } | null = null;

			if (uid) {
				sub = this.profileService.getProfileLive(uid).subscribe({
					next: (res) => {
						if (res) {
							this.profileDataSig.set(res as User);
							// Keep original behavior: update localStorage with latest profile
							localStorage.setItem("user", JSON.stringify(res));
						} else {
							this.profileDataSig.set(
								this.authService.currentUser(),
							);
						}
					},
					error: (err) => {
						console.error(
							"getProfileLive subscription error:",
							err,
						);
						this.profileDataSig.set(this.authService.currentUser());
					},
				});
			} else {
				// Fallback to current auth service state if no UID is available
				this.profileDataSig.set(this.authService.currentUser());
			}

			// Cleanup previous subscription whenever the UID changes or component is destroyed
			onCleanup(() => {
				sub?.unsubscribe();
				sub = null;
			});
		});

		// Reflect signal values to plain fields used in template
		effect(() => {
			const data = this.profileDataSig();
			this.profileData = data;
			this.profilePictureUrl = this.resolveProfilePictureUrl(data);
			// Do NOT navigate to logout when data is temporarily null; just show a default avatar
		});
	}

	public onToggleSidenav() {
		this.sidenavToggle.emit();
	}

	public onImageLoadError() {
		this.profilePictureUrl = "/assets/dummy-user-profile-picture.png";
	}

	// Helper to compute the correct profile image URL
	private resolveProfilePictureUrl(profile: User | null): string {
		if (!profile) {
			return "/assets/dummy-user-profile-picture.png";
		}
		if (profile.useUserAttachedPhoto && profile.userAttachedPhotoURL) {
			return profile.userAttachedPhotoURL;
		}
		if (profile.providerPhotoURL) {
			return profile.providerPhotoURL;
		}
		return "/assets/dummy-user-profile-picture.png";
	}
}
