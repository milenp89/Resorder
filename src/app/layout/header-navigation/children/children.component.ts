import {
	Component,
	ViewChild,
	ChangeDetectionStrategy,
	input,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { NavItem } from "@shared/models/index.models";
import { MatMenu, MatMenuItem, MatMenuTrigger } from "@angular/material/menu";
import { MatIcon } from "@angular/material/icon";
import { MatDivider } from "@angular/material/divider";

@Component({
	selector: "app-header-navigation-children",
	templateUrl: "./children.component.html",
	styleUrls: ["./children.component.scss"],
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		MatMenu,
		MatMenuItem,
		MatMenuTrigger,
		MatIcon,
		MatDivider,
		RouterLink,
	],
})
export class HeaderNavigationChildrenComponent {
	// Signal-based input
	childrenNavItems = input<NavItem[] | undefined>(undefined);

	// Expose the MatMenu instance so parent triggers can reference menu.childMenu
	@ViewChild("childMenu", { static: true }) public childMenu!: MatMenu;
}
