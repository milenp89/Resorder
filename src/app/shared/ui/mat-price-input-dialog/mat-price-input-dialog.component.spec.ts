import { waitForAsync, ComponentFixture, TestBed } from "@angular/core/testing";

import { MatPriceInputDialogComponent } from "./mat-price-input-dialog.component.js";

describe("MatPriceInputDialogComponent", () => {
	let component: MatPriceInputDialogComponent;
	let fixture: ComponentFixture<MatPriceInputDialogComponent>;

	beforeEach(waitForAsync(() => {
		TestBed.configureTestingModule({
			imports: [MatPriceInputDialogComponent],
		}).compileComponents();
	}));

	beforeEach(() => {
		fixture = TestBed.createComponent(MatPriceInputDialogComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
