import { ComponentFixture, TestBed } from "@angular/core/testing";

import { CompaniesEditOrNewComponent } from "./companies-edit-or-new.component";

describe("CompaniesEditOrNewComponent", () => {
	let component: CompaniesEditOrNewComponent;
	let fixture: ComponentFixture<CompaniesEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [CompaniesEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(CompaniesEditOrNewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
