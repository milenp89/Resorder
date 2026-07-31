import { waitForAsync, ComponentFixture, TestBed } from "@angular/core/testing";

import { MatInformDialogComponent } from "./mat-inform-dialog.component";

describe("MatInformDialogComponent", () => {
	let component: MatInformDialogComponent;
	let fixture: ComponentFixture<MatInformDialogComponent>;

	beforeEach(waitForAsync(() => {
		TestBed.configureTestingModule({
			imports: [MatInformDialogComponent],
		}).compileComponents();
	}));

	beforeEach(() => {
		fixture = TestBed.createComponent(MatInformDialogComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
