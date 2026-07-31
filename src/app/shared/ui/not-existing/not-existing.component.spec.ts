import { ComponentFixture, TestBed } from "@angular/core/testing";

import { NotExistingComponent } from "./not-existing.component";

describe("NotExistingComponent", () => {
	let component: NotExistingComponent;
	let fixture: ComponentFixture<NotExistingComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [NotExistingComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(NotExistingComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it("should create", () => {
		expect(component).toBeTruthy();
	});
});
