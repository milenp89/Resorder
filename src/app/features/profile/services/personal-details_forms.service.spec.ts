import { TestBed } from "@angular/core/testing";

import { ProfilePersonalDetailsFormsService } from "./profile-personal-details_forms.service";

describe("ProfileAddressesService", () => {
	let service: ProfilePersonalDetailsFormsService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(ProfilePersonalDetailsFormsService);
	});

	it("should be created", () => {
		expect(service).toBeTruthy();
	});
});
