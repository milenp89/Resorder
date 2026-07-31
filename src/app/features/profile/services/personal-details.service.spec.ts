import { TestBed } from "@angular/core/testing";

import { ProfilePersonalDetailsService } from "./profile-personal-details.service";

describe("ProfilePersonalDetailsService", () => {
	let service: ProfilePersonalDetailsService;

	beforeEach(() => {
		TestBed.configureTestingModule({});
		service = TestBed.inject(ProfilePersonalDetailsService);
	});

	it("should be created", () => {
		expect(service).toBeTruthy();
	});
});
