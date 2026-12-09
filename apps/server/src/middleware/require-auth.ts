import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { verifyAccessToken } from "../lib/tokens.js";
import { ACCESS_COOKIE } from "../modules/auth/auth.cookies.js";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token: string | undefined = req.cookies?.[ACCESS_COOKIE];
  if (!token) {
    throw new HttpError(401, "Not authenticated");
  }

  try {
    req.userId = verifyAccessToken(token);
  } catch {
    // The frontend retries via /api/auth/refresh on this 401.
    throw new HttpError(401, "Invalid or expired access token");
  }

  next();
};
