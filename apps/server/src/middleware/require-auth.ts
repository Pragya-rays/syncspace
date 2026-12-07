import type { RequestHandler } from "express";
import { HttpError } from "../lib/http-error.js";
import { verifyAccessToken } from "../lib/tokens.js";
import { ACCESS_COOKIE } from "../modules/auth/auth.cookies.js";

// Put this in front of any route that needs a logged-in user:
//   router.get("/me", requireAuth, handler)
// It reads the access token cookie, verifies it, and stores the user id on req.
export const requireAuth: RequestHandler = (req, _res, next) => {
  const token: string | undefined = req.cookies?.[ACCESS_COOKIE];
  if (!token) {
    throw new HttpError(401, "Not authenticated");
  }

  try {
    req.userId = verifyAccessToken(token);
  } catch {
    // Expired, tampered with, or signed with another secret.
    // The frontend reacts to this 401 by calling POST /api/auth/refresh.
    throw new HttpError(401, "Invalid or expired access token");
  }

  next();
};
