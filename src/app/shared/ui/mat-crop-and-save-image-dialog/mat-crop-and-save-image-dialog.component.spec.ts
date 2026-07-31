import { waitForAsync, ComponentFixture, TestBed } from "@angular/core/testing";

import { MatCropAndSaveImageDialogComponent } from "./mat-crop-and-save-image-dialog.component";

describe("MatCropAndSaveImageDialogComponent", () => {
	let component: MatCropAndSaveImageDialogComponent;
	let fixture: ComponentFixture<MatCropAndSaveImageDialogComponent>;

	beforeEach(waitForAsync(() => {
		TestBed.configureTestingModule({
			imports: [MatCropAndSaveImageDialogComponent],
		}).compileComponents();
	}));

	beforeEach(() => {
		fixture = TestBed.createComponent(MatCropAndSaveImageDialogComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
