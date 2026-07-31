import { Timestamp } from "firebase/firestore";

export type FilterOperation =
	| "equal"
	| "startsWith"
	| "on"
	| "after"
	| "before";

interface BaseFilter {
	filterColumn: string;
	filterOperation: FilterOperation;
}

export interface StartsWithFilter extends BaseFilter {
	filterOperation: "startsWith";
	filterValue: string;
}

export interface EqualFilter extends BaseFilter {
	filterOperation: "equal";
	filterValue: string | boolean;
}

export type FilterValue = string | boolean | Date | Timestamp;

export interface DateFilter extends BaseFilter {
	filterOperation: "on" | "after" | "before";
	filterValue: Date | Timestamp; // date-only filters; exclude string to prevent union issues in string handlers
}

export type FilterObject = StartsWithFilter | EqualFilter | DateFilter;
