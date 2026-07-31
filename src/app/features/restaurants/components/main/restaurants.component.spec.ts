import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsMainComponent } from "./restaurants.component";

describe("RestaurantsMainComponent", () => {
	let component: RestaurantsMainComponent;
	let fixture: ComponentFixture<RestaurantsMainComponent>;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [RestaurantsMainComponent],
		});
		fixture = TestBed.createComponent(RestaurantsMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
