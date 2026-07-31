import { TestBed } from "@angular/core/testing";

import { EditOrNewFormItemService } from "./edit-or-new-form-item.service";

describe("EditOrNewFormItemService", () => {
	let service: EditOrNewFormItemService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(EditOrNewFormItemService);
	});

	it("should be created", () => {
		expect(service).toBeTruthy();
	});
});
