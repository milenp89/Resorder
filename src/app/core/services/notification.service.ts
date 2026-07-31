import { Injectable, inject } from "@angular/core";
import { ToastrService, IndividualConfig } from "ngx-toastr";

@Injectable({
	providedIn: "root",
})
export class NotificationService {
	private readonly toastr = inject(ToastrService);

	private readonly config: Partial<IndividualConfig> = {
		closeButton: false,
		timeOut: 2000,
		extendedTimeOut: 500,
		enableHtml: true,
		progressBar: true,
		progressAnimation: "decreasing",
		positionClass: "toast-top-left",
		tapToDismiss: true,
	};

	info(msg?: string): void {
		this.toastr.info(msg ?? "", " ", this.config);
	}

	success(msg?: string): void {
		this.toastr.success(msg ?? "", " ", this.config);
	}

	warn(msg?: string): void {
		this.toastr.warning(msg ?? "", " ", this.config);
	}

	error(msg?: string): void {
		this.toastr.error(msg ?? "", " ", this.config);
	}
}
