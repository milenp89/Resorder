import { ComponentFixture, TestBed } from "@angular/core/testing";

import { EditOrNewFormItemComponent } from "./edit-or-new-form-item.component";

describe("EditOrNewFormItemComponent", () => {
	let component: EditOrNewFormItemComponent;
	let fixture: ComponentFixture<EditOrNewFormItemComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [EditOrNewFormItemComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(EditOrNewFormItemComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
