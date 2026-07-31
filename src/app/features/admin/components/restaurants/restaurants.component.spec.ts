import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminRestaurantsMainComponent } from "./admin-restaurants-main.component";

describe("AdminRestaurantsMainComponent", () => {
	let component: AdminRestaurantsMainComponent;
	let fixture: ComponentFixture<AdminRestaurantsMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminRestaurantsMainComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminRestaurantsMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
