import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ProfilePersonalDetailsViewComponent } from "./view.component";

describe("ProfilePersonalDetailsViewComponent", () => {
	let component: ProfilePersonalDetailsViewComponent;
	let fixture: ComponentFixture<ProfilePersonalDetailsViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ProfilePersonalDetailsViewComponent],
		}).compileComponents();
	});

	beforeEach(() => {
		fixture = TestBed.createComponent(ProfilePersonalDetailsViewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
