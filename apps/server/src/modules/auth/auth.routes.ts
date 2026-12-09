import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "./auth.cookies.js";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const input = registerSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.register(input);
  setAuthCookies(res, accessToken, refreshToken);
  res.status(201).json({ user });
});

authRouter.post("/login", async (req, res) => {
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

authRouter.post("/forgot-password", async (req, res) => {
  const { email } = forgotPasswordSchema.parse(req.body);
  await authService.requestPasswordReset(email);
  res.status(204).end();
});

authRouter.post("/reset-password", async (req, res) => {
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
