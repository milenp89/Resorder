import { ComponentFixture, TestBed } from "@angular/core/testing";

import { CompaniesCompanyUsersViewComponent } from "./view.component";

describe("CompaniesCompanyUsersViewComponent", () => {
	let component: CompaniesCompanyUsersViewComponent;
	let fixture: ComponentFixture<CompaniesCompanyUsersViewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CompaniesCompanyUsersViewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(CompaniesCompanyUsersViewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
