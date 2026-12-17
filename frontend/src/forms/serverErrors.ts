import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ValidationError } from "../api/client";

/** Shows the server's 422 messages under their fields and moves focus to the first.
 * Returns a message for the whole form when the error isn't about fields. */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, Path<T>> = {},
): string | null {
  if (!(error instanceof ValidationError)) {
    return error instanceof Error ? error.message : "Something went wrong.";
  }
  const entries = Object.entries(error.errors);
  let unmatched: string | null = null;
  entries.forEach(([field, message], index) => {
    const name = (fieldMap[field] ?? field) as Path<T>;
    if (field === "record" || field === "body") unmatched = message;
    else setError(name, { type: "server", message }, { shouldFocus: index === 0 });
  });
  return unmatched;
}

export const trimOrNull = (value: string): string | null => (value.trim() === "" ? null : value.trim());
