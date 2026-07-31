import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsViewComponent } from "./view.component";

describe("RestaurantsViewComponent", () => {
	let component: RestaurantsViewComponent;
	let fixture: ComponentFixture<RestaurantsViewComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [RestaurantsViewComponent],
		});
		fixture = TestBed.createComponent(RestaurantsViewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
