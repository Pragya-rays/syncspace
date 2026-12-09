import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export function signAccessToken(userId: string): string {
  // JWTs are readable by anyone, so keep the payload to the user id.
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): string {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"], // reject tokens that claim a different algorithm
  });
  if (typeof payload === "string" || !payload.sub) {
    throw new Error("Malformed access token");
  }
  return payload.sub;
}

export function generateRandomToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  // Plain SHA-256 is fine: the token is already 256 random bits, unlike a password.
  return crypto.createHash("sha256").update(token).digest("hex");
}
