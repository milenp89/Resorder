import { ComponentFixture, TestBed } from "@angular/core/testing";

import { HeaderNavigationChildrenComponent } from "./children.component";

describe("HeaderNavigationChildrenComponent", () => {
	let component: HeaderNavigationChildrenComponent;
	let fixture: ComponentFixture<HeaderNavigationChildrenComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [HeaderNavigationChildrenComponent],
		}).compileComponents();
	});

	beforeEach(() => {
		fixture = TestBed.createComponent(HeaderNavigationChildrenComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
