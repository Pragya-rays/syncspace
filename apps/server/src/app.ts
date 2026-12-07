// Builds the Express app (middleware + routes) WITHOUT starting it.
// index.ts starts it; the tests (tests/*.test.ts) import this same app and send
// it fake requests with supertest, without opening a real port.
import cookieParser from "cookie-parser";
import express from "express";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { invitesRouter } from "./modules/invites/invites.routes.js";
import { workspacesRouter } from "./modules/workspaces/workspaces.routes.js";

export const app = express();

app.disable("x-powered-by"); // don't advertise "Express" in every response header

// ─── Middleware: runs on every request, in this order ───
app.use(express.json({ limit: "100kb" })); // JSON body → req.body (rejects huge bodies)
app.use(cookieParser()); // Cookie header → req.cookies

// ─── Routes ───

// Health check: used by you, by Docker/Render later, and by uptime monitors.
// It reports "ok" only if the API can actually reach the database.
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", db: "up" });
  } catch {
    res.status(503).json({ status: "degraded", db: "down" });
  }
});

app.use("/api/auth", authRouter);
app.use("/api/workspaces", workspacesRouter); // + nested /:workspaceId/invites and /boards
app.use("/api/invites", invitesRouter);

// No route matched: answer in JSON (Express's default is an HTML page).
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler goes LAST, after all routes.
app.use(errorHandler);
