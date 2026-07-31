import {
	Component,
	OnInit,
	Input,
	Output,
	ViewChild,
	EventEmitter,
	ChangeDetectionStrategy,
} from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { AuthService } from "@core/services/auth.service";
import { NavItem } from "../../../shared/models/index.models";
import { SideNavigationMainComponent } from "../side-navigation.component";
import { MatMenu, MatMenuItem, MatMenuTrigger } from "@angular/material/menu";
import { MatIcon } from "@angular/material/icon";

@Component({
	selector: "app-side-navigation-children",
	templateUrl: "./children.component.html",
	styleUrls: ["./children.component.css"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [MatMenu, MatMenuItem, MatMenuTrigger, MatIcon, RouterLink],
})
export class SideNavigationChildrenComponent implements OnInit {
	@Output() sidenavClose = new EventEmitter();
	@Input() childrenNavItems: NavItem[] | undefined;
	@ViewChild("buildMenu", { static: true }) public buildMenu: any;

	constructor(
		public router: Router,
		public authenticationService: AuthService,
		private sideNavigationMain: SideNavigationMainComponent,
	) {}

	ngOnInit(): void {}

	// authorizedCheck(allowedRoles: string[] = []) {
	// 	const isAuthorized =
	// 		this.authenticationService.isAuthorized(allowedRoles);
	// 	return isAuthorized;
	// }

	public onSidenavClose() {
		this.sideNavigationMain.onSidenavClose();
	}
}
