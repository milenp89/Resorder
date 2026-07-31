import {
	Component,
	OnInit,
	Output,
	EventEmitter,
	signal,
	Signal,
	inject,
	ChangeDetectionStrategy,
} from "@angular/core";
import { AuthService } from "@core/services/auth.service";
import { NavItem } from "@shared/models/nav-items.model";
import sidebarItemsJson from "./side-navigation-items.json";
import { MatNavList, MatListItem } from "@angular/material/list";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatIcon } from "@angular/material/icon";
import { SideNavigationChildrenComponent } from "./children/children.component";
import { RouterLink } from "@angular/router";

@Component({
	selector: "app-side-navigation-main",
	templateUrl: "./side-navigation.component.html",
	styleUrls: ["./side-navigation.component.css"],
	changeDetection: ChangeDetectionStrategy.Eager,
	imports: [
		MatNavList,
		MatListItem,
		MatMenuTrigger,
		MatIcon,
		SideNavigationChildrenComponent,
		RouterLink,
	],
})
export class SideNavigationMainComponent implements OnInit {
	public readonly authService = inject(AuthService);

	@Output() sidenavClose = new EventEmitter();

	readonly navItems: Signal<NavItem[]> = signal(
		sidebarItemsJson as NavItem[],
	);
	constructor() {}

	ngOnInit(): void {}

	public onSidenavClose() {
		this.sidenavClose.emit();
	}
}
