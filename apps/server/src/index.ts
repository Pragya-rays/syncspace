import { env } from "./config/env.js"; // must load first
import { createServer } from "node:http";
import { app } from "./app.js";
import { closeQueues } from "./jobs/queues.js";
import { prisma } from "./lib/prisma.js";
import { closeRedis, connectRedis, redis } from "./lib/redis.js";
import { attachRealtime, closeRealtime } from "./realtime/realtime.js";

// Fail fast: without Redis, live updates can't reach the other servers.
try {
  await connectRedis();
} catch (err) {
  console.error(`❌ Can't reach Redis at ${env.REDIS_URL}. Is Docker running? (npm run db:up)`);
  console.error(err instanceof Error ? err.message : err);
  redis.disconnect(); // stop ioredis retrying in the background
  process.exit(1);
}

// One HTTP server for both: Express answers requests, Socket.IO takes the WebSocket upgrades.
const server = createServer(app);
// Proxies in front of us (Next.js's /api rewrite, a load balancer) reuse idle connections.
// Node closes them after 5 s, so a reuse at that moment fails with "socket hang up".
// Keeping them open longer than the proxy does means the proxy always closes first.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000; // must be longer than keepAliveTimeout
attachRealtime(server);

server.listen(env.PORT, () => {
  console.log(`API and live updates on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  await closeRealtime(); // also closes the HTTP server
  await closeQueues();
  await closeRedis();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
