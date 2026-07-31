import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminCompaniesMainComponent } from "./companies.component";

describe("AdminCompaniesMainComponent", () => {
	let component: AdminCompaniesMainComponent;
	let fixture: ComponentFixture<AdminCompaniesMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminCompaniesMainComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminCompaniesMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
