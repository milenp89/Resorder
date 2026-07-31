import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ProfileAddressesViewComponent } from "./profile-addresses-view.component";

describe("ProfileAddressesViewComponent", () => {
	let component: ProfileAddressesViewComponent;
	let fixture: ComponentFixture<ProfileAddressesViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ProfileAddressesViewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(ProfileAddressesViewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
