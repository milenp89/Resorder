import { ComponentFixture, TestBed } from "@angular/core/testing";

import { EditOrNewFormUsersComponent } from "./edit-or-new-form-users.component";

describe("EditOrNewFormUsersComponent", () => {
	let component: EditOrNewFormUsersComponent;
	let fixture: ComponentFixture<EditOrNewFormUsersComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [EditOrNewFormUsersComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(EditOrNewFormUsersComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
