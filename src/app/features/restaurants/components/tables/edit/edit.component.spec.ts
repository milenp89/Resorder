import { ComponentFixture, TestBed } from "@angular/core/testing";

import { RestaurantsRestaurantTablesEditOrNewComponent } from "./edit.component";

describe("RestaurantsRestaurantTablesEditOrNewComponent", () => {
	let component: RestaurantsRestaurantTablesEditOrNewComponent;
	let fixture: ComponentFixture<RestaurantsRestaurantTablesEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [RestaurantsRestaurantTablesEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(
			RestaurantsRestaurantTablesEditOrNewComponent,
		);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
