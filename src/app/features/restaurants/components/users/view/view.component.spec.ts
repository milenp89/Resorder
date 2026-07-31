import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsRestaurantUsersViewComponent } from "./restaurants-restaurant-users-view.component";

describe("RestaurantsRestaurantUsersViewComponent", () => {
	let component: RestaurantsRestaurantUsersViewComponent;
	let fixture: ComponentFixture<RestaurantsRestaurantUsersViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [RestaurantsRestaurantUsersViewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(
			RestaurantsRestaurantUsersViewComponent,
		);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
