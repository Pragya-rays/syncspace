// An error that knows which HTTP status code it should produce.
// Anywhere in the code: `throw new HttpError(401, "Invalid email or password")`.
// The error handler (middleware/error-handler.ts) turns it into a JSON response.
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}
