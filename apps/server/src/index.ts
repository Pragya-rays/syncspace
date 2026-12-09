import { env } from "./config/env.js"; // must load first
import { createServer } from "node:http";
import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { attachRealtime, closeRealtime } from "./realtime/realtime.js";

// One HTTP server for both: Express answers requests, Socket.IO takes the WebSocket upgrades.
const server = createServer(app);
attachRealtime(server);

server.listen(env.PORT, () => {
  console.log(`API and live updates on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  await closeRealtime(); // also closes the HTTP server
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
