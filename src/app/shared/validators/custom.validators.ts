import { AbstractControl, ValidationErrors, ValidatorFn } from "@angular/forms";

/**
 * Validates that an entity name (for Company, Restaurant, Item, etc.) does not contain forbidden special characters.
 * The regex is hardcoded for consistent reuse.
 * @param control The form control to validate.
 * @returns An error object `{ invalidNameFormat: true }` if validation fails, otherwise `null`.
 */
export function entityNameValidator(control: AbstractControl): ValidationErrors | null {
	if (!control.value) {
		// If there's no value, don't validate. Let `required` handle it.
		return null;
	}

	// The hardcoded regex of forbidden characters.
	const forbiddenCharsPattern = /[@!^&\\/#,+()$~%'":*?<>{}]/;

	// Test if the input string contains any of the forbidden characters.
	const hasForbiddenChars = forbiddenCharsPattern.test(control.value);

	return hasForbiddenChars ? { invalidNameFormat: true } : null;
}

/**
 * Validates that the control's value is a number.
 * Returns an error if `isNaN()` is true after converting the value.
 * @param control The form control to validate.
 * @returns An error object `{ invalidNumber: true }` if validation fails, otherwise `null`.
 */
export function numericValidator(control: AbstractControl): ValidationErrors | null {
	// An empty field is not an invalid number; it's just not filled in.
	// Let the `required` validator handle empty cases.
	if (control.value === null || control.value === "" || control.value === undefined) {
		return null;
	}

	// The unary plus (+) operator is a concise way to convert a value to a number.
	// `isNaN` checks if the result of the conversion is "Not-a-Number".
	return isNaN(+control.value) ? { invalidNumber: true } : null;
}

// Custom validator for exactly 4 digits
export function digitsValidator(digits: number, orEmpty: boolean = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value?.toString().trim();;

	// Allow empty value (0 digits) when `orEmpty` is true, so that it doesn't conflict with `Validators.required`.
    if (orEmpty && !value) {
      return null;
    }


    const isValid = new RegExp(`^\\d{${digits}}$`).test(value);
    return isValid ? null : { invalidDigits: true };
  };
}