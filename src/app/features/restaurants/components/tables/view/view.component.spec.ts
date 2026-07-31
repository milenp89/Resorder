import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsRestaurantTablesViewComponent } from "./restaurants-restaurant-tables-view.component";

describe("RestaurantsRestaurantTablesViewComponent", () => {
	let component: RestaurantsRestaurantTablesViewComponent;
	let fixture: ComponentFixture<RestaurantsRestaurantTablesViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [RestaurantsRestaurantTablesViewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(
			RestaurantsRestaurantTablesViewComponent,
		);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
