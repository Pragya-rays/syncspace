// HTTP layer for auth: read the request, call the service, send the response.
// Mounted at /api/auth in app.ts, so "/login" here means POST /api/auth/login.
import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from "./auth.cookies.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  // parse() returns clean, typed data or throws a ZodError (→ 400 in the error handler).
  const input = registerSchema.parse(req.body);
  const { user, accessToken, refreshToken } = await authService.register(input);
  setAuthCookies(res, accessToken, refreshToken);
  res.status(201).json({ user }); // 201 Created: a new account exists now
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
    res.status(204).end(); // 204 No Content: success, nothing to send back
  } catch (err) {
    // The session is dead: remove the useless cookies, then let the error
    // handler send the 401.
    clearAuthCookies(res);
    throw err;
  }
});

authRouter.post("/logout", async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  res.status(204).end();
});

// requireAuth runs first; if the access token is missing/invalid, it throws a 401
// and this handler never runs.
authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await authService.getMe(req.userId!); // "!": requireAuth guarantees it's set
  res.json({ user });
});
