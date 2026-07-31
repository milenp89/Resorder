import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ProfilePersonalDetailsEditComponent } from "./profile-personal-details-edit.component";

describe("ProfilePersonalDetailsEditComponent", () => {
	let component: ProfilePersonalDetailsEditComponent;
	let fixture: ComponentFixture<ProfilePersonalDetailsEditComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ProfilePersonalDetailsEditComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(ProfilePersonalDetailsEditComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
