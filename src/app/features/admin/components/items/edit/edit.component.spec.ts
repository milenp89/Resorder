import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminItemsEditOrNewComponent } from "./admin-items-edit-or-new.component";

describe("AdminItemsEditOrNewComponent", () => {
	let component: AdminItemsEditOrNewComponent;
	let fixture: ComponentFixture<AdminItemsEditOrNewComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminItemsEditOrNewComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminItemsEditOrNewComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
