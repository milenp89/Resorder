import { ComponentFixture, TestBed } from "@angular/core/testing";

import { CompaniesCompanyUsersEditOrNewComponent } from "./edit.component";

describe("CompaniesCompanyUsersEditOrNewComponent", () => {
	let component: CompaniesCompanyUsersEditOrNewComponent;
	let fixture: ComponentFixture<CompaniesCompanyUsersEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CompaniesCompanyUsersEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(
			CompaniesCompanyUsersEditOrNewComponent,
		);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
