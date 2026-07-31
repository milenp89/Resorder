import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ProfileAddressesEditOrNewComponent } from "./edit.component";

describe("ProfileAddressesEditOrNewComponent", () => {
	let component: ProfileAddressesEditOrNewComponent;
	let fixture: ComponentFixture<ProfileAddressesEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ProfileAddressesEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(ProfileAddressesEditOrNewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
