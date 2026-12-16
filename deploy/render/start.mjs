// Starts all of SyncSpace in ONE container, for Render's free plan (one free web service):
//   1. apply database migrations (free services have no separate pre-deploy step)
//   2. the API on port 4000, reachable only inside the container
//   3. once the API answers /health: the worker, and the web app on $PORT, the one port
//      Render sends visitors to. The web app forwards /api and the live socket to the API.
// If any of the three stops unexpectedly, everything stops, so Render restarts the container.
import { spawn } from "node:child_process";

const SERVER_DIR = "/app/server/apps/server";
const WEB_SERVER = "/app/web/apps/web/server.js";
const API_PORT = "4000";

// Render gives every web service its public https:// address; invite links need it.
const shared = { ...process.env, WEB_URL: process.env.WEB_URL || process.env.RENDER_EXTERNAL_URL };

const children = [];
let stopping = false;

function start(name, args, options) {
  const child = spawn(process.execPath, args, { stdio: "inherit", ...options });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    console.error(`${name} stopped (${signal ?? `exit code ${code}`}), stopping the others`);
    stop(1);
  });
  children.push(child);
}

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  // Each process has its own SIGTERM handler that closes connections cleanly.
  for (const child of children) child.kill("SIGTERM");
  const forceQuit = setTimeout(() => process.exit(exitCode), 20_000);
  Promise.all(children.map((child) => (child.exitCode === null ? new Promise((r) => child.once("exit", r)) : null))).then(
    () => {
      clearTimeout(forceQuit);
      process.exit(exitCode);
    },
  );
}
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));

// 1. Migrations. A failure stops here: better no app than one with the wrong tables.
const migrate = spawn("npm", ["run", "db:deploy"], { cwd: SERVER_DIR, env: shared, stdio: "inherit" });
const migrateCode = await new Promise((resolve) => migrate.on("exit", resolve));
if (migrateCode !== 0) {
  console.error("Database migrations failed, not starting");
  process.exit(1);
}

// 2. The API. The heap limits keep the three processes inside the free plan's 512 MB.
start("api", ["--max-old-space-size=160", "dist/index.js"], { cwd: SERVER_DIR, env: { ...shared, PORT: API_PORT } });

// Wait until it can actually serve (its /health checks the database).
for (let waited = 0; ; waited += 500) {
  if (stopping) break;
  const ok = await fetch(`http://127.0.0.1:${API_PORT}/health`).then((r) => r.ok, () => false);
  if (ok) break;
  if (waited > 60_000) {
    console.error("The API didn't become healthy within 60 s");
    stop(1);
    break;
  }
  await new Promise((r) => setTimeout(r, 500));
}

// 3. The worker and the web app.
if (!stopping) {
  start("worker", ["--max-old-space-size=128", "dist/worker.js"], { cwd: SERVER_DIR, env: { ...shared, PORT: API_PORT } });
  start("web", ["--max-old-space-size=128", WEB_SERVER], {
    env: { ...shared, HOSTNAME: "0.0.0.0", PORT: process.env.PORT || "10000" },
  });
}
