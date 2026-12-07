import "dotenv/config"; // must be the first import: loads .env into process.env
import express from "express";
import { prisma } from "./lib/prisma.js"; // NodeNext: relative imports end in .js

const app = express();
app.use(express.json());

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

const PORT = Number(process.env.PORT) || 4000;
const server = app.listen(PORT, () => {
  console.log(`API on http://localhost:${PORT}`);
});

// Graceful shutdown: stop accepting requests, then close DB connections.
async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
