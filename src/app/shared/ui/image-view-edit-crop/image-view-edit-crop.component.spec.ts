import { ComponentFixture, TestBed } from "@angular/core/testing";

import { ImageViewEditCropComponent } from "./image-view-edit-crop.component";

describe("ImageViewEditCropComponent", () => {
	let component: ImageViewEditCropComponent;
	let fixture: ComponentFixture<ImageViewEditCropComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [ImageViewEditCropComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(ImageViewEditCropComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
