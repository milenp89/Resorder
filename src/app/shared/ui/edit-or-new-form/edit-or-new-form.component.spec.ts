import { ComponentFixture, TestBed } from "@angular/core/testing";

import { EditOrNewFormComponent } from "./edit-or-new-form.component";

describe("EditOrNewFormComponent", () => {
	let component: EditOrNewFormComponent;
	let fixture: ComponentFixture<EditOrNewFormComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [EditOrNewFormComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(EditOrNewFormComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
