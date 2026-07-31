import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsRestaurantUsersEditOrNewComponent } from "./edit.component";

describe("RestaurantsRestaurantUsersEditOrNewComponent", () => {
	let component: RestaurantsRestaurantUsersEditOrNewComponent;
	let fixture: ComponentFixture<RestaurantsRestaurantUsersEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [RestaurantsRestaurantUsersEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(
			RestaurantsRestaurantUsersEditOrNewComponent,
		);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
