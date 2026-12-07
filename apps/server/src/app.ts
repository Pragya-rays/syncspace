// Builds the Express app (middleware + routes) WITHOUT starting it.
// index.ts starts it; on Day 3 the tests import this same app and send it
// fake requests, without opening a real port.
import cookieParser from "cookie-parser";
import express from "express";
import { prisma } from "./lib/prisma.js";
import { errorHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/auth.routes.js";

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

// No route matched: answer in JSON (Express's default is an HTML page).
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler goes LAST, after all routes.
app.use(errorHandler);
