// Load test: how many requests a second SyncSpace answers, how fast, and how quickly a
// change reaches everyone watching a board.
//
//   npm run load-test                                  against http://localhost:3200
//   BASE_URL=https://your-app.up.railway.app npm run load-test
//
// http://localhost:3200 is the production build on this machine (docker-compose.prod.yml).
// It goes through the web app's /api proxy, the same path a real browser takes.
// It signs up a throwaway user with its own workspace, so it never touches real data.
// Settings (environment variables): CONNECTIONS (50), DURATION seconds per test (20),
// SOCKETS (50), MOVES (30).
import autocannon from "autocannon";
import { io } from "socket.io-client";

const BASE = (process.env.BASE_URL ?? "http://localhost:3200").replace(/\/$/, "");
const CONNECTIONS = Number(process.env.CONNECTIONS ?? 50);
const DURATION = Number(process.env.DURATION ?? 20);
const SOCKETS = Number(process.env.SOCKETS ?? 50);
const MOVES = Number(process.env.MOVES ?? 30);

// ─── Setup: a user, a workspace from a template, its board ───

async function api(path, { cookie, ...init } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} answered ${res.status}: ${await res.text()}`);
  return res;
}

const email = `load-test-${Date.now()}@example.com`;
const registered = await api("/auth/register", {
  method: "POST",
  body: JSON.stringify({ name: "Load test", email, password: "load-test-password" }),
});
// Only the access cookie: every request below is an ordinary signed-in request.
const cookie = registered.headers
  .getSetCookie()
  .map((c) => c.split(";")[0])
  .find((c) => c.startsWith("access_token="));

const { workspace } = await (
  await api("/workspaces", {
    method: "POST",
    cookie,
    body: JSON.stringify({ name: "Load test", template: "product-sprint" }),
  })
).json();
const { boards } = await (await api(`/workspaces/${workspace.id}/boards`, { cookie })).json();
const boardPath = `/workspaces/${workspace.id}/boards/${boards[0].id}`;
const { board } = await (await api(boardPath, { cookie })).json();
const columnIds = board.columns.map((c) => c.id);
const taskIds = board.columns.flatMap((c) => c.tasks.map((t) => t.id));

console.log(`Target: ${BASE}`);
console.log(`Board with ${columnIds.length} columns and ${taskIds.length} cards, signed in as ${email}\n`);

// ─── HTTP: autocannon keeps CONNECTIONS requests in flight for DURATION seconds ───

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function run(title, options) {
  return autocannon({
    url: `${BASE}/api${boardPath}`,
    connections: CONNECTIONS,
    duration: DURATION,
    headers: { cookie, "content-type": "application/json" },
    ...options,
    title,
  });
}

function summary(result) {
  return {
    test: result.title,
    "req/s": Math.round(result.requests.average),
    "p50 ms": result.latency.p50,
    "p99 ms": result.latency.p99,
    requests: result.requests.total,
    "non-2xx": result.non2xx,
    errors: result.errors + result.timeouts,
  };
}

console.log(`Reading the board: ${CONNECTIONS} connections for ${DURATION} s...`);
const reads = await run("Read a board (GET)");

console.log(`Moving cards: ${CONNECTIONS} connections for ${DURATION} s...`);
const moves = await run("Move a card (POST)", {
  // Each request moves a random card to the top of a random column.
  requests: [
    {
      method: "POST",
      setupRequest: (req) => ({
        ...req,
        path: `/api${boardPath}/tasks/${pick(taskIds)}/move`,
        body: JSON.stringify({ columnId: pick(columnIds), afterId: null }),
      }),
    },
  ],
});

// ─── Live updates: SOCKETS viewers on the board, then MOVES moves one at a time ───
// Measures from sending the move to each viewer receiving "task:moved": what a teammate
// sees, including the time the API takes to save the move.

console.log(`Live updates: ${SOCKETS} viewers, ${MOVES} moves...`);
const sockets = await Promise.all(
  Array.from({ length: SOCKETS }, () => {
    // Same path and addTrailingSlash as the web app (lib/live.ts): Next.js redirects
    // "/api/socket.io/" to "/api/socket.io", which a socket can't follow.
    const socket = io(BASE, {
      path: "/api/socket.io",
      addTrailingSlash: false,
      transports: ["websocket"],
      extraHeaders: { cookie },
    });
    return new Promise((resolve, reject) => {
      socket.once("connect_error", reject);
      socket.once("connect", () => {
        socket.emit("board:join", board.id, (result) =>
          result.ok ? resolve(socket) : reject(new Error(`board:join failed: ${result.error}`)),
        );
      });
    });
  }),
);

const delays = [];
let missed = 0;
for (let i = 0; i < MOVES; i++) {
  const started = performance.now();
  const arrivals = sockets.map(
    (socket) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => {
          socket.off("task:moved", onMove);
          resolve(null);
        }, 5000);
        function onMove() {
          clearTimeout(timer);
          resolve(performance.now() - started);
        }
        socket.once("task:moved", onMove);
      }),
  );
  await api(`${boardPath}/tasks/${pick(taskIds)}/move`, {
    method: "POST",
    cookie,
    body: JSON.stringify({ columnId: pick(columnIds), afterId: null }),
  });
  for (const delay of await Promise.all(arrivals)) {
    if (delay === null) missed++;
    else delays.push(delay);
  }
}
for (const socket of sockets) socket.close();

delays.sort((a, b) => a - b);
const percentile = (p) => Math.round(delays[Math.min(delays.length - 1, Math.floor((p / 100) * delays.length))]);

// ─── Results ───

console.log("\nHTTP");
console.table([summary(reads), summary(moves)]);
console.log("Live updates (move sent → viewer receives it)");
console.table([
  {
    viewers: SOCKETS,
    moves: MOVES,
    deliveries: delays.length,
    missed,
    "p50 ms": percentile(50),
    "p95 ms": percentile(95),
    "max ms": Math.round(delays.at(-1)),
  },
]);
