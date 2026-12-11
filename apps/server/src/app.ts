// No listen() here so tests can use the app with supertest; index.ts starts it.
import cookieParser from "cookie-parser";
import express from "express";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { invitesRouter } from "./modules/invites/invites.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { workspacesRouter } from "./modules/workspaces/workspaces.routes.js";

export const app = express();

app.disable("x-powered-by");
// So req.ip is the visitor's address, not the proxy's (rate limits count by IP).
app.set("trust proxy", env.TRUST_PROXY);

// ─── Middleware ───
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

// ─── Routes ───

// Only "ok" if the database is reachable.
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "degraded", db: "down" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/workspaces", workspacesRouter);
app.use("/api/invites", invitesRouter);
app.use("/api/notifications", notificationsRouter);

// JSON 404 instead of Express's default HTML page.
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Must be registered last.
app.use(errorHandler);
