import { AbstractControl, ValidationErrors, ValidatorFn } from "@angular/forms";

/**
 * A custom validator factory that checks if the control's value exists in a predefined list of allowed values.
 * An empty value is considered valid to not conflict with Validators.required.
 * @param allowedValues The array of strings or numbers that are considered valid.
 * @param errorKey The key for the error object returned if validation fails. Defaults to 'mustMatch'.
 * @returns A ValidatorFn that returns an error if the value is not in the list, or null if it is valid.
 */
export function mustMatchValidator(allowedValues: (string | number)[]): ValidatorFn {
	return (control: AbstractControl): ValidationErrors | null => {
		// If there is no value, let the `required` validator handle it.
		if (control.value === null || control.value === "") {
			return null;
		}

		const valueExists = allowedValues.includes(control.value);

		// If value exists in the list, it's valid (return null).
		// Otherwise, it's invalid (return an error object).
		return valueExists ? null : { mustMatch: true };
	};
}