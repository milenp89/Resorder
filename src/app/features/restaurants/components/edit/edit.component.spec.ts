import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsEditOrNewComponent } from "./edit.component";

describe("EditOrNewComponent", () => {
	let component: RestaurantsEditOrNewComponent;
	let fixture: ComponentFixture<RestaurantsEditOrNewComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [RestaurantsEditOrNewComponent],
		});
		fixture = TestBed.createComponent(RestaurantsEditOrNewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
