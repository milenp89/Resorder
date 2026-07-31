import { TestBed } from "@angular/core/testing";

import { EditOrNewFormService } from "./edit-or-new-form.service";

describe("EditOrNewFormService", () => {
	let service: EditOrNewFormService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(EditOrNewFormService);
	});

	it("should be created", () => {
		expect(service).toBeTruthy();
	});
});
