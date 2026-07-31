import { waitForAsync, ComponentFixture, TestBed } from "@angular/core/testing";

import { MatQuantityInputDialogComponent } from "./mat-quantity-input-dialog.component.js";

describe("MatQuantityInputDialogComponent", () => {
	let component: MatQuantityInputDialogComponent;
	let fixture: ComponentFixture<MatQuantityInputDialogComponent>;

	beforeEach(waitForAsync(() => {
		TestBed.configureTestingModule({
			imports: [MatQuantityInputDialogComponent],
		}).compileComponents();
	}));

	beforeEach(() => {
		fixture = TestBed.createComponent(MatQuantityInputDialogComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
