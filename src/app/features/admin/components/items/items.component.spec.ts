import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminItemsMainComponent } from "./admin-items-main.component";

describe("AdminItemsMainComponent", () => {
	let component: AdminItemsMainComponent;
	let fixture: ComponentFixture<AdminItemsMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminItemsMainComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminItemsMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
