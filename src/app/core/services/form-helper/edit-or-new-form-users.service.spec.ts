import { TestBed } from "@angular/core/testing";

import { EditOrNewFormUsersService } from "./edit-or-new-form-users.service";

describe("EditOrNewFormUsersService", () => {
	let service: EditOrNewFormUsersService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(EditOrNewFormUsersService);
	});

	it("should be created", () => {
		expect(service).toBeTruthy();
	});
});
