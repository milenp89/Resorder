import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminItemsViewComponent } from "./view.component";

describe("AdminItemsViewComponent", () => {
	let component: AdminItemsViewComponent;
	let fixture: ComponentFixture<AdminItemsViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminItemsViewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminItemsViewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
