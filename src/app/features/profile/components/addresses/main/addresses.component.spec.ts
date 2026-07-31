import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ProfileAddressesMainComponent } from "./addresses.component";

describe("ProfileAddressesMainComponent", () => {
	let component: ProfileAddressesMainComponent;
	let fixture: ComponentFixture<ProfileAddressesMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ProfileAddressesMainComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(ProfileAddressesMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
