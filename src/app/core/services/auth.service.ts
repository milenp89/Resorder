// auth.service.ts
import {
	Injectable,
	NgZone,
	inject,
	signal,
	computed,
	DestroyRef,
	Injector,
	runInInjectionContext,
} from "@angular/core";
import { Router } from "@angular/router";
import {
	User as AuthUser,
	AuthProvider,
	GoogleAuthProvider,
	createUserWithEmailAndPassword,
	sendEmailVerification,
	sendPasswordResetEmail,
	signInWithEmailAndPassword,
	signInWithPopup,
	signInWithRedirect,
	signOut,
} from "firebase/auth";
import {
	Firestore,
	doc,
	setDoc,
	serverTimestamp,
	getDoc,
} from "@angular/fire/firestore";
import { Auth, authState } from "@angular/fire/auth";
import { User } from "@shared/models/user.model";
import { NotificationService } from "./notification.service";
import { LoggingService } from "./logging.service";

@Injectable({
	providedIn: "root",
})
export class AuthService {
	// --- SIGNALS FOR USER STATE ---
	private readonly _currentUser = signal<User | null>(null);
	public readonly currentUser = this._currentUser.asReadonly();

	public readonly isLoggedIn = computed(() => {
		const user = this.currentUser();
		return (
			!!user && user.emailVerified !== false && user.status === "enabled"
		);
	});

	public readonly userId = computed(() => this.currentUser()?.uid ?? "");

	// --- DI SERVICES ---
	private readonly firestore: Firestore = inject(Firestore);
	private readonly router: Router = inject(Router);
	private readonly ngZone: NgZone = inject(NgZone);
	private readonly auth: Auth = inject(Auth);
	private readonly notificationService: NotificationService =
		inject(NotificationService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly injector = inject(Injector);
	private readonly loggingService = inject(LoggingService);

	constructor() {
		// Use AngularFire's authState observable to stay inside Angular injection/zone context
		const sub = authState(this.auth).subscribe(async (userAuth) => {
			// Any AngularFire call inside this callback is already safe; extra safety added in methods via runInInjectionContext
			if (userAuth) {
				if (userAuth.emailVerified) {
					// Try to read profile; on permission error or missing doc, create it
					const userProfile = await this.getUserProfileFromFirestore(
						userAuth.uid,
					).catch(async (err: any) => {
						// If rules prevent initial read, try to create/merge the profile instead of logging the user out
						if (err?.code === "permission-denied") {
							const created = await this.SetUserData(userAuth);
							return created
								? await this.getUserProfileFromFirestore(
										userAuth.uid,
									).catch(() => null)
								: null;
						}
						return null;
					});

					if (userProfile) {
						// 1. Set the state
						this._currentUser.set(userProfile);

						// 2. Persist the state
						localStorage.setItem(
							"user",
							JSON.stringify(userProfile),
						);
					} else {
						// Auth exists but profile not readable/created yet -> create now
						const created = await this.SetUserData(userAuth);
						if (created) {
							this.ngZone.run(() => {
								this.router.navigate(["/profile"]);
							});
						}
					}
				} else {
					// Email not verified
					this._currentUser.set(null);
					localStorage.removeItem("user");
					this.ngZone.run(() =>
						this.router.navigate(["verify-email-address"]),
					);
				}
			} else {
				// No authenticated user
				this._currentUser.set(null);
				localStorage.removeItem("user");
			}
		});

		// Ensure cleanup if the app ever tears down this root service (e.g., tests)
		this.destroyRef.onDestroy(() => sub.unsubscribe());

		// Initialize _currentUser from localStorage if available on service creation
		const storedUser = localStorage.getItem("user");
		if (storedUser) {
			try {
				const user = JSON.parse(storedUser) as User;
				this._currentUser.set(user);
			} catch (e) {
				this.loggingService.error(
					"Error parsing user from localStorage:",
					e,
				);
				localStorage.removeItem("user");
			}
		}
	}

	// Sign in with email/password
	SignIn(email: string, password: string) {
		return runInInjectionContext(this.injector, () => {
			return signInWithEmailAndPassword(this.auth, email, password)
				.then((result) => {
					// Immediately ensure profile is created to avoid read-before-exists or rules errors
					return this.checkIfUserExistsAndCreateItIfNot(
						result.user || null,
					);
				})
				.catch((error) => {
					this.notificationService.error(error.message);
					throw error;
				});
		});
	}

	// Sign up with email/password
	// Sign up with email/password
	SignUp(email: string, password: string) {
		return runInInjectionContext(this.injector, () => {
			return createUserWithEmailAndPassword(this.auth, email, password)
				.then((result) => {
					this.SendVerificationMail(result.user);
				})
				.catch((error) => {
					this.notificationService.error(error.message);
					throw error;
				});
		});
	}

	// Send email verification when new user sign up
	SendVerificationMail(user: AuthUser | null = this.auth.currentUser) {
		return runInInjectionContext(this.injector, () => {
			if (user) {
				return sendEmailVerification(user)
					.then(() => {
						this.notificationService.info(
							"Верификационният имейл е изпратен успешно. Моля, проверете пощата си.",
						);
						this.ngZone.run(() =>
							this.router.navigate(["verify-email-address"]),
						);
					})
					.catch((error) => {
						this.notificationService.error(
							"Неуспешно изпращане на верификационен имейл: " +
								error.message,
						);
						throw error;
					});
			}
			return Promise.reject(
				"No user is currently signed in to send verification email.",
			);
		});
	}

	// Reset Forgot password
	ForgotPassword(passwordResetEmail: string) {
		return runInInjectionContext(this.injector, () => {
			return sendPasswordResetEmail(this.auth, passwordResetEmail)
				.then(() => {
					this.notificationService.success(
						"Password reset email sent, check your inbox.",
					);
					this.ngZone.run(() => {
						this.router.navigate(["/login"], {
							queryParams: { email: passwordResetEmail },
						});
					});
				})
				.catch((error) => {
					this.notificationService.error(error.message);
					throw error;
				});
		});
	}

	isAuthorized(allowedRoles: string[] = []): boolean {
		const user = this.currentUser();
		const userRole = user ? (user.role ?? null) : null;
		if (!userRole) {
			return false;
		}
		if (allowedRoles.length === 0) return true; // if no roles specified, just check if logged in
		return allowedRoles.includes(userRole);
	}

	// Sign in with Google
	GoogleAuth(returnUrl: string) {
		// We pass the provider, but handle the navigation in the component
		return runInInjectionContext(this.injector, () => {
			return this.AuthLogin(new GoogleAuthProvider()).then(() => {
				// After AuthLogin is successful, just return the URL for the component to use
				return returnUrl;
			});
		});
	}

	// Auth logic to run auth providers with popup -> fallback to redirect for COOP/blocked-popup cases
	AuthLogin(provider: AuthProvider) {
		return runInInjectionContext(this.injector, () => {
			return signInWithPopup(this.auth, provider)
				.then((result) => {
					return this.checkIfUserExistsAndCreateItIfNot(
						result.user || null,
					);
				})
				.catch(async (error) => {
					// Handle COOP/popup issues by falling back to redirect
					const isPopupIssue =
						error?.code === "auth/popup-blocked" ||
						error?.code === "auth/cancelled-popup-request" ||
						(typeof error?.message === "string" &&
							error.message
								.toLowerCase()
								.includes("cross-origin") &&
							error.message.toLowerCase().includes("opener"));
					if (isPopupIssue) {
						try {
							await signInWithRedirect(this.auth, provider);
							return;
						} catch (redirectErr) {
							this.notificationService.error(
								redirectErr instanceof Error
									? redirectErr.message
									: "Google redirect sign-in failed.",
							);
							throw redirectErr;
						}
					}

					this.notificationService.error(error.message);
					throw error;
				});
		});
	}

	// Centralized Firestore user profile fetch, always executed inside Angular injection context
	private async getUserProfileFromFirestore(
		uid: string,
	): Promise<User | null> {
		return runInInjectionContext(this.injector, async () => {
			try {
				const userDocRef = doc(this.firestore, "users", uid);
				const docSnap = await getDoc(userDocRef);
				return docSnap.exists() ? (docSnap.data() as User) : null;
			} catch (error) {
				this.loggingService.error(
					`getUserProfileFromFirestore() failed for UID <${uid}>:`,
					error,
				);
				// Re-throw so callers can distinguish permission errors from "not exists"
				throw error;
			}
		});
	}

	// SetUserData logic (executed inside Angular injection context)
	async SetUserData(user: AuthUser | null): Promise<boolean> {
		if (!user || !user.uid || !user.email) {
			this.loggingService.error(
				"SetUserData called with invalid user data:",
				user,
			);
			this.notificationService.error(
				"Грешка при запазване на потребителски данни: невалиден потребител.",
			);
			return false;
		}

		return runInInjectionContext(this.injector, async () => {
			const userRef = doc(this.firestore, `users/${user.uid}`);
			const docSnap = await getDoc(userRef).catch(() => null);

			let userData: User;
			if (docSnap && docSnap.exists()) {
				const existingData = docSnap.data() as User;
				userData = {
					...existingData,
					email: user.email,
					displayName: user.displayName || existingData.displayName,
					emailVerified: user.emailVerified,
					providerPhotoURL:
						user.photoURL || existingData.providerPhotoURL,
					phoneNumber: user.phoneNumber || existingData.phoneNumber,
					updatedAt: serverTimestamp(),
				} as User;
			} else {
				const firstName = user.displayName
					? user.displayName.split(" ")[0]
					: null;
				const lastName =
					user.displayName && user.displayName.split(" ").length > 1
						? user.displayName.split(" ").slice(1).join(" ")
						: null;

				userData = {
					uid: user.uid,
					email: user.email,
					displayName: user.displayName,
					emailVerified: user.emailVerified,
					providerPhotoURL: user.photoURL,
					userAttachedPhotoURL: null,
					useUserAttachedPhoto: !!user.photoURL,
					gender: null,
					phoneNumber: user.phoneNumber,
					firstName,
					lastName,
					country: "",
					place: null,
					neighborhood: null,
					defaultAddress: null,
					role: "user",
					status: "enabled",
					createdAt: serverTimestamp(),
					updatedAt: serverTimestamp(),
					postCode: null,
					placeDistrictMunicipality: null,
					district: null,
					municipality: null,
					street: null,
					streetNumber: null,
				} as User;
			}

			return setDoc(userRef, userData, { merge: true })
				.then(() => {
					this._currentUser.set(userData);
					localStorage.setItem("user", JSON.stringify(userData));
					this.notificationService.success(
						"Вписахте се успешно. Моля сега попълнете потребителските си данни.",
					);
					return true;
				})
				.catch((error) => {
					this.loggingService.error(
						`Error setting up data for user with ID <${user.uid}> and email <${user.email}. Logging out:`,
						error,
					);
					this.notificationService.error(
						`Грешка при запазване на потребителски данни: ${error.message}`,
					);
					this._currentUser.set(null);
					localStorage.removeItem("user");
					this.ngZone.run(() => this.router.navigate(["logout"]));
					return false;
				});
		});
	}

	// Sign out
	SignOut() {
		return runInInjectionContext(this.injector, () => {
			return signOut(this.auth)
				.then(() => {
					this._currentUser.set(null);
					localStorage.removeItem("user");
				})
				.catch((error) => {
					this.notificationService.error(
						"Грешка при отписване: " + error.message,
					);
					throw error;
				});
		});
	}

	// Ensure profile exists or create it; avoid logging out on Firestore read permission errors
	async checkIfUserExistsAndCreateItIfNot(userAuth: AuthUser | null) {
		if (!userAuth || !userAuth.uid) {
			this.loggingService.warn(
				"checkIfUserExistsAndCreateItIfNot called with invalid userAuth:",
				userAuth,
			);
			return;
		}

		try {
			// Attempt to read profile
			let userProfile: User | null = null;
			try {
				userProfile = await this.getUserProfileFromFirestore(
					userAuth.uid,
				);
			} catch (err: any) {
				if (err?.code === "permission-denied") {
					// If read is not permitted, try to create the profile document
					const created = await this.SetUserData(userAuth);
					if (created) {
						userProfile = await this.getUserProfileFromFirestore(
							userAuth.uid,
						).catch(() => null);
					}
				} else {
					// Other errors -> try to create as well
					await this.SetUserData(userAuth);
				}
			}

			if (userProfile) {
				this._currentUser.set(userProfile);
				localStorage.setItem("user", JSON.stringify(userProfile));
			} else {
				// If profile still missing/unreadable, ensure SetUserData runs as a last resort
				await this.SetUserData(userAuth);
			}
		} catch (error) {
			this.loggingService.error(
				"checkIfUserExistsAndCreateItIfNot() failed with error:",
				error,
			);
			this.notificationService.error(
				"Възникна грешка при зареждане или създаване на потребителския профил.",
			);
			// Do not auto-logout here; allow the user to retry or navigate manually
		}
	}
}
