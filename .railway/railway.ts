// The whole Railway project in one file ("infrastructure as code"): three services built
// from this repo, plus Postgres and Redis. Railway doesn't read this file by itself; you
// apply it with the Railway CLI (see DAY10.md):
//   railway config plan     shows what would change, changes nothing
//   railway config apply    makes those changes after you confirm
//
//   browser ──https──▶ web (Next.js, the only public service)
//                        │ /api/* and the live socket, over Railway's private network
//                        ▼
//                       api (Express + Socket.IO) ──▶ postgres, redis ◀── worker (BullMQ)
import { type BuildConfig, defineRailway, github, group, postgres, project, redis, service } from "railway/iac";

// Every push to main deploys, but only once GitHub Actions (.github/workflows/ci.yml) has
// passed on that commit: a push that breaks a test never reaches the live site.
const repo = github("Pragya-rays/syncspace", { branch: "main", checkSuites: true });

// The API and the worker share one image (apps/server/Dockerfile) and differ only in the
// start command. Changes elsewhere in the repo (the web app, docs) don't redeploy them.
const serverBuild: BuildConfig = {
  builder: "DOCKERFILE",
  dockerfilePath: "apps/server/Dockerfile",
  watchPatterns: ["apps/server/**", "package-lock.json"],
};

export default defineRailway(() => {
  const db = postgres("postgres");
  const cache = redis("redis");

  const serverEnv = {
    NODE_ENV: "production",
    DATABASE_URL: db.env.DATABASE_URL,
    REDIS_URL: cache.env.REDIS_URL,
    // Invite and reset links point here. Railway fills in web's public domain.
    WEB_URL: "https://${{web.RAILWAY_PUBLIC_DOMAIN}}",
    // Requests reach the API through exactly one proxy, the web app, which passes on the
    // X-Forwarded-For header Railway's edge set. Trusting 1 hop gives the visitor's own IP.
    TRUST_PROXY: "1",
  };

  const api = service("api", {
    source: repo,
    build: serverBuild,
    start: "node dist/index.js",
    // Runs after the build and before the new version takes traffic. If a migration
    // fails, the deploy stops and the old version keeps running.
    preDeploy: "npm run db:deploy",
    healthcheck: "/health",
    env: {
      ...serverEnv,
      // Fixed, so the web app knows where to find the API.
      PORT: "4000",
      // Made once by Railway on the first apply, then kept. Sealed: nobody can read it back.
      JWT_ACCESS_SECRET: { generator: "${{secret(64)}}", isSealed: true },
    },
  });

  const worker = service("worker", {
    source: repo,
    build: serverBuild,
    start: "node dist/worker.js",
    env: {
      ...serverEnv,
      // The worker never signs tokens; the shared config check just needs a value.
      JWT_ACCESS_SECRET: { generator: "${{secret(64)}}", isSealed: true },
    },
  });

  const web = service("web", {
    source: repo,
    build: {
      builder: "DOCKERFILE",
      dockerfilePath: "apps/web/Dockerfile",
      watchPatterns: ["apps/web/**", "package-lock.json"],
    },
    healthcheck: "/",
    env: {
      // Read while building (the Dockerfile declares both as ARGs). api.railway.internal is
      // the API's name on the private network, so /api never leaves Railway.
      API_URL: "http://api.railway.internal:4000",
      NEXT_PUBLIC_SITE_URL: "https://${{RAILWAY_PUBLIC_DOMAIN}}",
    },
  });

  return project("syncspace", {
    resources: [group("Backend", [db, cache, api, worker]), web],
    variables: {
      // You set these two in Railway's dashboard once you have an email provider (DAY10.md).
      // Listed here so `railway config apply` leaves them alone instead of deleting them.
      ignore: ["worker/SMTP_URL", "worker/MAIL_FROM"],
    },
  });
});
