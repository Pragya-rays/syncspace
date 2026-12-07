import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/http-error.js";

// The ONE place that turns errors into HTTP responses.
// Express recognizes an error handler by its 4 parameters (err, req, res, next).
// Express 5 forwards errors thrown in async route handlers here automatically.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Bad input: Zod tells us exactly which fields failed and why.
  if (err instanceof ZodError) {
    res.status(400).json({
      error: "Validation failed",
      issues: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  // Errors we threw on purpose (401, 404, 409...).
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  // Errors from Express itself, e.g. express.json() got malformed JSON (status 400).
  if (typeof err?.status === "number" && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: err.expose ? err.message : "Bad request" });
    return;
  }

  // Anything else is a bug. Log the details for us, but never send them to the
  // client: stack traces can leak file paths, queries, even secrets.
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
};
