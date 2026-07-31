export interface NavItem {
	displayName: string;
	disabled?: boolean;
	iconName?: string;
	route?: string;
	allowedRoles: string[];
	children?: NavItem[];
}
