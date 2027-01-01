import { useState } from "react";
import type { FormEvent } from "react";

// Messages, by the field's id.
export type FieldErrors = Record<string, string | undefined>;

function messageFor(input: HTMLInputElement, missing: string | undefined) {
  // badInput is a date or time that's only partly typed, or doesn't exist.
  if (input.validity.badInput) return `Enter a full, valid ${input.type}.`;
  if (input.validity.typeMismatch) return `Enter a valid ${input.type} address.`;
  return missing;
}

// The browser checks a form's fields when it's submitted. This shows the problems
// under the fields, in place of the browser's own bubble. `missing` has what to
// say when each field is empty, by the field's id.
//
// Put `formProps` on the form and `fieldProps(id)` on each field, with a
// <FieldError> under it.
export function useFieldErrors(missing: Record<string, string>) {
  const [errors, setErrors] = useState<FieldErrors>({});

  const formProps = {
    // Runs once for each field with a problem. The form isn't submitted.
    onInvalidCapture(e: FormEvent<HTMLFormElement>) {
      e.preventDefault(); // no bubble
      const input = e.target as HTMLInputElement;
      const message = messageFor(input, missing[input.id]);
      setErrors((current) => ({ ...current, [input.id]: message }));
      // The browser only does this when it shows the bubble.
      if (input === input.form?.querySelector(":invalid")) input.focus();
    },
    onInputCapture(e: FormEvent<HTMLFormElement>) {
      const { id } = e.target as HTMLInputElement;
      setErrors((current) => (current[id] ? { ...current, [id]: undefined } : current));
    },
  };

  // `hintId` is for a field that already has a hint for screen readers.
  function fieldProps(id: string, hintId?: string) {
    const ids = [errors[id] && `${id}-error`, hintId].filter(Boolean);
    return {
      id,
      "aria-invalid": errors[id] ? true : undefined,
      "aria-describedby": ids.join(" ") || undefined,
    };
  }

  return { errors, formProps, fieldProps, clearErrors: () => setErrors({}) };
}
