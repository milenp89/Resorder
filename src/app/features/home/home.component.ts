import { Component, ChangeDetectionStrategy } from "@angular/core";
import { SharedData, User } from "../../shared/models/index.models";
import { StateService } from "@core/services/state.service";
import { CommonModule } from "@angular/common";

@Component({
	selector: "app-home",
	templateUrl: "./home.component.html",
	styleUrls: ["./home.component.scss"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [CommonModule],
})
export class HomeComponent {
	version: string = "1";
	loading = false;
	users: User[] = [];

	constructor(private stateService: StateService) {}

	ngOnInit() {
		this.stateService.setData({
			matCardTitle: "Начало",
		});
		this.loading = true;
	}

	ngOnDestroy() {
		this.stateService.setData(new SharedData());
	}
}
