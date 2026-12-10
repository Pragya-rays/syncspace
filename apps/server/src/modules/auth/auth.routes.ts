import { Router } from "express";
import { byEmail, byIp, rateLimit } from "../../middleware/rate-limit.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "./auth.cookies.js";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";

export const authRouter = Router();

// ─── Rate limits ───
// Per IP: one machine can't hammer the routes. Per email: guesses spread over many IPs
// still hit a cap for that account, and nobody can flood one inbox with reset emails.
const MINUTE = 60;
const HOUR = 60 * MINUTE;

const limits = {
  login: [
    rateLimit({ name: "login:ip", limit: 30, windowSeconds: 15 * MINUTE, key: byIp }),
    rateLimit({ name: "login:email", limit: 10, windowSeconds: 15 * MINUTE, key: byEmail }),
  ],
  register: [rateLimit({ name: "register:ip", limit: 10, windowSeconds: HOUR, key: byIp })],
  forgotPassword: [
    rateLimit({ name: "forgot:ip", limit: 10, windowSeconds: HOUR, key: byIp }),
    rateLimit({ name: "forgot:email", limit: 3, windowSeconds: HOUR, key: byEmail }),
  ],
  resetPassword: [rateLimit({ name: "reset:ip", limit: 20, windowSeconds: 15 * MINUTE, key: byIp })],
};

authRouter.post("/register", ...limits.register, async (req, res) => {
  const input = registerSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.register(input);
  setAuthCookies(res, accessToken, refreshToken);
  res.status(201).json({ user });
});

authRouter.post("/login", ...limits.login, async (req, res) => {
  const input = loginSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.login(input);
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ user });
});

authRouter.post("/refresh", async (req, res) => {
  try {
    const { accessToken, refreshToken } = await authService.refresh(req.cookies?.[REFRESH_COOKIE]);
    setAuthCookies(res, accessToken, refreshToken);
    res.status(204).end();
  } catch (err) {
    // Session is dead, so clear the stale cookies before the 401.
    clearAuthCookies(res);
    throw err;
  }
});

authRouter.post("/logout", async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  res.status(204).end();
});

authRouter.post("/forgot-password", ...limits.forgotPassword, async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  await authService.requestPasswordReset(email);
  res.status(204).end();
});

authRouter.post("/reset-password", ...limits.resetPassword, async (req, res) => {
  const input = resetPasswordSchema.parse(req.body);
  await authService.resetPassword(input);
  // This browser's session (if any) was just revoked too.
  clearAuthCookies(res);
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await authService.getMe(req.userId!);
  res.json({ user });
});
