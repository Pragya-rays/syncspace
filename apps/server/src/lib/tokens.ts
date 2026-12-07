import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

// Access token: short-lived JWT, checked on every request WITHOUT a database query.
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

// Refresh token: long-lived random string, stored (hashed) in the database,
// used only to get a new access token. Can be revoked.
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function signAccessToken(userId: string): string {
  // Payload is just { sub: userId, iat, exp }. Anyone can READ a JWT (it's only
  // base64), so never put secrets in it. The signature stops anyone CHANGING it.
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId, // "sub" claim: who this token is about
    expiresIn: ACCESS_TOKEN_TTL_SECONDS, // "exp" claim
    algorithm: "HS256",
  });
}

/** Returns the user id inside a valid token. Throws if invalid or expired. */
export function verifyAccessToken(token: string): string {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"], // only accept the algorithm we sign with
  });
  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Malformed access token");
  }
  return payload.sub;
}

// Used for refresh tokens AND invite tokens: any secret that only needs to be
// unguessable (not readable like a JWT).
export function generateRandomToken(): string {
  // 32 random bytes = 256 bits: impossible to guess. base64url is URL- and cookie-safe.
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  // SHA-256 is fine here (unlike for passwords): the token is already 256 random
  // bits, so there's nothing to brute-force. And it's fast enough for every refresh.
  return crypto.createHash("sha256").update(token).digest("hex");
}
