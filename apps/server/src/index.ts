// Entry point: starts the HTTP server. The app itself is defined in app.ts.
import { env } from "./config/env.js"; // first: loads and validates .env
import { app } from "./app.js"; // NodeNext: relative imports end in .js
import { prisma } from "./lib/prisma.js";

const server = app.listen(env.PORT, () => {
  console.log(`API on http://localhost:${env.PORT}`);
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
