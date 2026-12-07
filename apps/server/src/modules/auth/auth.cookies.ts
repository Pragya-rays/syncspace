import type { CookieOptions, Response } from "express";
import { isProduction } from "../../config/env.js";
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS } from "../../lib/tokens.js";

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const baseOptions: CookieOptions = {
  httpOnly: true, // JavaScript in the page can't read it, so an XSS bug can't steal it
  secure: isProduction, // HTTPS only in production (localhost uses plain HTTP)
  sameSite: "lax", // not sent on requests started by other websites (CSRF protection)
};

// The access token goes to every API route; the refresh token ONLY to /api/auth/*.
// Less traffic carrying the powerful token = fewer places it can leak.
const accessOptions: CookieOptions = { ...baseOptions, path: "/" };
const refreshOptions: CookieOptions = { ...baseOptions, path: "/api/auth" };

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...accessOptions,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000, // maxAge is in milliseconds
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...refreshOptions,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearAuthCookies(res: Response) {
  // A cookie is only cleared if path (and other options) match how it was set.
  res.clearCookie(ACCESS_COOKIE, accessOptions);
  res.clearCookie(REFRESH_COOKIE, refreshOptions);
}
