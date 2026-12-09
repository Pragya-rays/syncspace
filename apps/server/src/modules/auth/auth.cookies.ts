import type { CookieOptions, Response } from "express";
import { isProduction } from "../../config/env.js";
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_MS } from "../../lib/tokens.js";

export const ACCESS_COOKIE = "access_token";
export const REFRESH_COOKIE = "refresh_token";

const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction, // localhost is plain HTTP
  sameSite: "lax",
};

// Scope the refresh token to /api/auth so it travels with as few requests as possible.
const accessOptions: CookieOptions = { ...baseOptions, path: "/" };
const refreshOptions: CookieOptions = { ...baseOptions, path: "/api/auth" };

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...accessOptions,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000, // ms
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...refreshOptions,
    maxAge: REFRESH_TOKEN_TTL_MS,
  });
}

export function clearAuthCookies(res: Response) {
  // Options must match the ones used to set the cookie or it won't clear.
  res.clearCookie(ACCESS_COOKIE, accessOptions);
  res.clearCookie(REFRESH_COOKIE, refreshOptions);
}
