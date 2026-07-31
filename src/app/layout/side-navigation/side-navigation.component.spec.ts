import { ComponentFixture, TestBed } from "@angular/core/testing";

import { SideNavigationMainComponent } from "./side-navigation-main.component";

describe("SideNavigationMainComponent", () => {
	let component: SideNavigationMainComponent;
	let fixture: ComponentFixture<SideNavigationMainComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SideNavigationMainComponent],
		}).compileComponents();
	});

	beforeEach(() => {
		fixture = TestBed.createComponent(SideNavigationMainComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
