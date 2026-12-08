import { isAxiosError } from "axios";

// The API's error shape (DAY2.md 2.8): { error, issues?: [{ field, message }] }
type ApiErrorBody = {
  error?: string;
  issues?: { field: string; message: string }[];
};

/** The HTTP status of a failed request, or undefined (network down, bug in our code...). */
export function getStatus(err: unknown): number | undefined {
  return isAxiosError(err) ? err.response?.status : undefined;
}

/** A sentence to show the user. Never a stack trace or "[object Object]". */
export function getErrorMessage(err: unknown): string {
  if (isAxiosError<ApiErrorBody>(err)) {
    if (!err.response) {
      return "Can't reach the server. Check your connection and try again.";
    }
    if (err.response.data?.error) {
      return err.response.data.error;
    }
  }
  return "Something went wrong. Please try again.";
}

/** Zod validation errors from the API, keyed by field name: { email: "Invalid email address" }. */
export function getFieldErrors(err: unknown): Record<string, string> {
  if (!isAxiosError<ApiErrorBody>(err)) return {};
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.response?.data?.issues ?? []) {
    fieldErrors[issue.field] ??= issue.message; // keep the first message per field
  }
  return fieldErrors;
}
