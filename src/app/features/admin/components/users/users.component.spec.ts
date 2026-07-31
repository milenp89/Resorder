import { ComponentFixture, TestBed } from "@angular/core/testing";

import { AdminUsersMainComponent } from "./admin-users-main.component";

describe("AdminUsersMainComponent", () => {
	let component: AdminUsersMainComponent;
	let fixture: ComponentFixture<AdminUsersMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AdminUsersMainComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(AdminUsersMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
