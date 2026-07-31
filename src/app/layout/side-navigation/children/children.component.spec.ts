import { ComponentFixture, TestBed } from "@angular/core/testing";

import { SideNavigationChildrenComponent } from "./side-navigation-children.component";

describe("SideNavigationChildrenComponent", () => {
	let component: SideNavigationChildrenComponent;
	let fixture: ComponentFixture<SideNavigationChildrenComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SideNavigationChildrenComponent],
		}).compileComponents();
	});

	beforeEach(() => {
		fixture = TestBed.createComponent(SideNavigationChildrenComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
