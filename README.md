# SyncSpace

A real-time collaboration workspace for teams: shared workspaces, role-based access control, Kanban boards that sync live across everyone's screen, activity feeds and notifications.

**Live:** https://syncspace-gvf6.onrender.com · Built in public over 10 days ([roadmap](#roadmap)).

> Hosted on a free plan that sleeps when idle, so the first visit can take about a minute to load.

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, TanStack Query, Axios, Tailwind CSS 4, Lenis, dnd-kit |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL 17 + Prisma 7 ORM |
| Real-time | Socket.IO with the Redis adapter |
| Cache and queues | Redis 7, BullMQ |
| Tooling | npm workspaces (monorepo), Docker Compose, Vitest, Playwright, GitHub Actions, autocannon |
| Hosting | Render (Docker, free plan) + Neon Postgres, set up in [`render.yaml`](render.yaml); Railway setup in [`.railway/railway.ts`](.railway/railway.ts) as the paid option |

## Features

- [x] Relational data model: users, workspaces, memberships with roles, boards, columns, tasks, comments, activity log, notifications
- [x] Health check that reports database availability (`200` / `503`)
- [x] Authentication: bcrypt password hashing, short-lived JWT access tokens and rotating refresh tokens (with reuse detection) in httpOnly cookies
- [x] Request validation with Zod and consistent JSON error responses
- [x] Workspaces with role-based access control (Owner / Admin / Member / Viewer), enforced on the server
- [x] Invite links bound to an email address, single-use, expiring after 7 days
- [x] Strict tenant isolation: non-members get `404` for every workspace route
- [x] Automated API tests (Vitest + supertest) against a separate test database
- [x] Next.js frontend: login and register, workspace dashboard, boards, members, invites and settings
- [x] Silent token refresh in the browser: one refresh at a time, even across tabs (Web Locks API)
- [x] Role-aware UI driven by the permissions the API returns, with the server still enforcing every rule
- [x] Accessible UI: labelled fields, native dialogs with focus trapping, skip link, reduced-motion support
- [x] Kanban boards with drag and drop (mouse, touch and keyboard) and optimistic updates
- [x] Live sync between users via Socket.IO, with presence ("who's viewing")
- [x] Redis: role cache, rate limits on login and sign-up, live updates shared across API instances
- [x] Background jobs with BullMQ in a separate worker process: emails with retries, activity feed, notifications, nightly cleanup
- [x] Notification bell, workspace activity tab, dark mode
- [x] End-to-end tests (Playwright) and CI (GitHub Actions)
- [x] Production deployment: Docker images, infrastructure as code (Render Blueprint, Railway IaC), migrations before each start, deploys only after CI passes
- [x] Load tested: see [Performance](#performance)

## Architecture

```
┌─────────────┐   REST (mutations)    ┌──────────────┐      ┌────────────┐
│  Next.js    │ ────────────────────▶ │ Express API  │ ───▶ │ PostgreSQL │
│  (web)      │ ◀──────────────────── │ + Socket.IO  │      └────────────┘
└─────────────┘   WebSocket (events)  └──────┬───────┘
                                             │ pub/sub, cache, queues
                                       ┌─────▼──────┐      ┌────────────┐
                                       │   Redis    │ ◀──▶ │  Worker    │
                                       └────────────┘      │  (BullMQ)  │
                                                           └────────────┘
```

Mutations go through REST, so they get validation, auth and RBAC checks. After a change is saved, the server broadcasts an event to everyone viewing that board over Socket.IO. Slow work (emails, notifications) is handed to a background worker so the API responds instantly.

## Data model

```
User ──< Membership >── Workspace ──< Board ──< Column ──< Task ──< Comment
              │                                              │
            role                                assignee / createdBy → User
```

- **Membership** is the join table between users and workspaces. It stores the **role**, so a user can have different roles in different workspaces.
- Columns and tasks are ordered with **fractional indexing** (`position Float`): moving a card updates one row instead of renumbering the list.

Full schema: [`apps/server/prisma/schema.prisma`](apps/server/prisma/schema.prisma)

## API

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | | API and database status |
| `POST` | `/api/auth/register` | | Create an account `{ name, email, password }`, sets auth cookies |
| `POST` | `/api/auth/login` | | Log in `{ email, password }`, sets auth cookies |
| `POST` | `/api/auth/refresh` | refresh cookie | Rotate tokens: new access token + new refresh token |
| `POST` | `/api/auth/logout` | refresh cookie | Revoke this session and clear cookies |
| `GET` | `/api/auth/me` | access cookie | The logged-in user |
| `POST` | `/api/workspaces` | logged in | Create a workspace `{ name }`; you become its OWNER |
| `GET` | `/api/workspaces` | logged in | Workspaces you belong to, with your role in each |
| `GET` | `/api/workspaces/:id` | any member | One workspace, with your role and the list of permissions you have in it |
| `PATCH` | `/api/workspaces/:id` | owner, admin | Rename `{ name }` |
| `DELETE` | `/api/workspaces/:id` | owner | Delete the workspace and everything in it |
| `GET` | `/api/workspaces/:id/members` | any member | Members and their roles |
| `PATCH` | `/api/workspaces/:id/members/:userId` | owner, admin | Change a role `{ role }` (only for members below you) |
| `DELETE` | `/api/workspaces/:id/members/:userId` | owner, admin | Remove a member (only below you) |
| `POST` | `/api/workspaces/:id/invites` | owner, admin | Invite `{ email, role }`, returns the invite link |
| `GET` | `/api/workspaces/:id/invites` | owner, admin | Pending invites |
| `DELETE` | `/api/workspaces/:id/invites/:inviteId` | owner, admin | Revoke an invite |
| `GET` | `/api/invites/:token` | | Preview an invite (workspace, inviter, role, status) before logging in |
| `POST` | `/api/invites/:token/accept` | logged in, invited email | Join the workspace |
| `GET` | `/api/workspaces/:id/boards` | any member | Boards of the workspace |
| `POST` | `/api/workspaces/:id/boards` | owner, admin, member | Create a board `{ name }` with default columns |
| `GET` | `/api/workspaces/:id/boards/:boardId` | any member | The board with its columns and cards, in order |
| `POST` | `.../boards/:boardId/columns` | owner, admin | Add a column `{ name }` |
| `PATCH` / `DELETE` | `.../boards/:boardId/columns/:columnId` | owner, admin | Rename / delete a column |
| `POST` | `.../boards/:boardId/columns/:columnId/move` | owner, admin | Reorder `{ afterId }` |
| `POST` | `.../boards/:boardId/tasks` | owner, admin, member | Add a card `{ columnId, title, ... }` |
| `PATCH` / `DELETE` | `.../boards/:boardId/tasks/:taskId` | owner, admin, member | Edit / delete a card |
| `POST` | `.../boards/:boardId/tasks/:taskId/move` | owner, admin, member | Move `{ columnId, afterId }` |
| `GET` | `.../boards/:boardId/tasks/:taskId/comments` | any member | Comments on a card, newest first, 30 per page (`?before=` for older ones) |
| `POST` | `.../boards/:boardId/tasks/:taskId/comments` | owner, admin, member | Add a comment `{ body }` |
| `PATCH` / `DELETE` | `.../tasks/:taskId/comments/:commentId` | the author (not as viewer) | Edit `{ body }` / delete your own comment |
| `GET` | `/api/workspaces/:id/activity` | any member | The workspace's activity feed |
| `GET` | `/api/notifications` | logged in | Your notifications and unread count |
| `POST` | `/api/notifications/read` | logged in | Mark notifications read |
| `POST` | `/api/auth/forgot-password` / `reset-password` | | Email a reset link / set a new password with it |

Every change to a board is also broadcast over Socket.IO (`/api/socket.io`) to everyone viewing that board.

### How authentication works

- Passwords are hashed with **bcrypt** (cost 12). Login runs bcrypt even for unknown emails, so response times don't reveal which accounts exist.
- The **access token** is a JWT valid for 15 minutes, sent in an `httpOnly` cookie and verified without a database query.
- The **refresh token** is a random 256-bit string valid for 7 days. Only its SHA-256 hash is stored, in the `RefreshToken` table, so sessions can be revoked. Its cookie is scoped to `/api/auth`.
- Every refresh **rotates** the token. If an already-used token shows up again, it was probably stolen, so every session of that user is revoked.
- Errors use one JSON shape: `{ "error": "..." }`, plus `issues: [{ field, message }]` for validation errors.

### How permissions work

- Roles live on `Membership`, so the same user can be OWNER in one workspace and VIEWER in another.
- [`permissions.ts`](apps/server/src/lib/permissions.ts) maps each permission (`board:create`, `member:invite`, ...) to the roles that have it. Routes declare what they need with the `requirePermission("board:create")` middleware.
- The middleware looks up the caller's role on every request, through a 60-second **Redis cache** that is cleared the moment a role changes or a member is removed, so changes apply immediately.
- Non-members get `404 Workspace not found`, never `403`, so they can't even learn that a workspace exists.
- On top of permissions, a **ladder rule** applies (OWNER > ADMIN > MEMBER > VIEWER): you can only change, remove or invite people *below* your own role. Admins can't touch other admins or the owner, and nobody can remove the owner.

| | Owner | Admin | Member | Viewer |
|---|:-:|:-:|:-:|:-:|
| View workspace, members, boards | ✅ | ✅ | ✅ | ✅ |
| Create boards | ✅ | ✅ | ✅ | |
| Invite, change roles, remove members | ✅ | ✅ (below admin) | | |
| Rename workspace | ✅ | ✅ | | |
| Delete workspace | ✅ | | | |

## Project structure

```
SyncSpace/
├── apps/
│   ├── server/              # Express API + BullMQ worker, Prisma schema, migrations, tests, Dockerfile
│   ├── web/                 # Next.js frontend, Dockerfile
│   └── e2e/                 # Playwright end-to-end tests
├── deploy/render/           # all-in-one image and start script for Render's free plan
├── render.yaml              # the Render setup as code (free deployment)
├── .railway/railway.ts      # the Railway setup as code (paid alternative)
├── .github/workflows/ci.yml # tests and builds on every push
├── scripts/load-test.mjs    # load test (HTTP and live updates)
├── docker-compose.yml       # PostgreSQL, Redis, Mailpit for local development
└── docker-compose.prod.yml  # the production images, run locally
```

## Getting started

### Prerequisites
- Node.js 24
- Docker Desktop

### Setup

```bash
# 1. Clone and install
git clone https://github.com/Pragya-rays/syncspace.git
cd syncspace
npm install

# 2. Start PostgreSQL and Redis
npm run db:up

# 3. Configure environment variables
cp apps/server/.env.example apps/server/.env
#    then set JWT_ACCESS_SECRET in apps/server/.env to a random value
#    (TEST_DATABASE_URL is already filled in; tests create that database themselves):
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 4. Create the database tables and generate the Prisma client
cd apps/server
npx prisma migrate dev
npx prisma generate
cd ../..

# 5. Load demo data
npm run db:seed

# 6. Run the API, and the worker in a second terminal (emails, activity feed)
npm run dev:server
npm run dev:worker

# 7. In a third terminal: configure and run the web app
cp apps/web/.env.example apps/web/.env.local
npm run dev:web
```

Check the API: http://localhost:4000/health should return `{"status":"ok","db":"up"}`.
Then open the app at **http://localhost:3000** and log in with a demo account (below).

> The browser only talks to the web app on port 3000. Next.js forwards every `/api/*` request to the API (`API_URL` in `apps/web/.env.local`), so pages and API share one origin: auth cookies work without CORS.

> PostgreSQL is exposed on port **5433** (not the default 5432) to avoid clashing with other local Postgres instances.

### Scripts (run from the repo root)

| Command | Description |
|---|---|
| `npm run db:up` / `db:down` | Start / stop PostgreSQL, Redis and Mailpit (emails at http://localhost:8025) |
| `npm run dev:server` | Start the API with auto-reload on port 4000 |
| `npm run dev:worker` | Start the background worker |
| `npm run dev:web` | Start the web app on port 3000 |
| `npm run build:web` | Production build of the web app |
| `npm run typecheck` | Type-check every workspace |
| `npm test` | Run the API tests (uses the separate `syncspace_test` database) |
| `npm run test:e2e` | Run the Playwright tests against their own copy of the app |
| `npm run prod:up` / `prod:down` | Build and run the production images locally (http://localhost:3200) |
| `npm run load-test` | Load test a running copy (`BASE_URL`, default http://localhost:3200) |
| `npm run db:migrate` | Create and apply a migration after a schema change |
| `npm run db:seed` | Reset the database to demo data |
| `npm run db:studio` | Open Prisma Studio to browse the data |

### Demo accounts (from the seed)

Password for all: `password123`

| User | Email | Role in "Acme Team" |
|---|---|---|
| Alice | alice@syncspace.dev | Owner |
| Bob | bob@syncspace.dev | Member |
| Carol | carol@syncspace.dev | Viewer |

## Deployment

The live version runs for free on [Render](https://render.com) with a [Neon](https://neon.com) Postgres database:

```
browser ──https──▶ one container on Render: web (Next.js) ──▶ API (Express + Socket.IO) ──▶ Neon Postgres
                                            worker (BullMQ) ─────────────────────────────▶ Render Key Value (Redis)
```

- **Set up as code:** [`render.yaml`](render.yaml) describes the service and the Redis instance; Render creates and updates them from it.
- **One container, three processes:** [`deploy/render/start.mjs`](deploy/render/start.mjs) runs the migrations, starts the API, waits for its health check, then starts the worker and the web app. If one process dies, the whole container restarts. Each process has a memory cap, so all three fit the free plan's 512 MB.
- **Only the web app is reachable from outside.** It forwards `/api/*` and the WebSocket to the API inside the container, so cookies stay first-party.
- **Every push to `main` deploys**, but only after GitHub Actions passes on that commit.
- **Refuses bad config:** in production the API won't start without `REDIS_URL` and `TRUST_PROXY`, an `https://` site address, and a real JWT secret.
- **Free plan trade-off:** the service sleeps after 15 minutes without visitors, and the first visit after that takes about a minute.

**Paid alternative, ready to use:** separate images for the web app and the API/worker ([`apps/web/Dockerfile`](apps/web/Dockerfile), [`apps/server/Dockerfile`](apps/server/Dockerfile)) and a [Railway](https://railway.com) project as code ([`.railway/railway.ts`](.railway/railway.ts)): five services on a private network, migrations as a pre-deploy step, nothing sleeps. Run those images locally with `npm run prod:up` (http://localhost:3200).

## Performance

[`scripts/load-test.mjs`](scripts/load-test.mjs) (autocannon plus real Socket.IO clients) against the production images, with the whole stack and the load generator on one laptop:

| Test | Result |
|---|---|
| Read a board, 50 concurrent connections | 135 req/s, p50 266 ms, p99 1.6 s, 0 errors |
| Move a card, 50 concurrent connections | 58 req/s, p50 737 ms, p99 2.0 s, 0 errors |
| Live update to 50 viewers of one board | 1,500 / 1,500 delivered, p50 48 ms, p95 284 ms |

Run it yourself: `npm run prod:up`, then `npm run load-test`.

## Roadmap

| Day | Focus | Status |
|---|---|---|
| 1 | Monorepo, Docker, database schema, seed data | ✅ Done |
| 2 | Authentication: bcrypt, JWT access/refresh tokens, Zod validation | ✅ Done |
| 3 | Workspaces, invites, RBAC, API tests | ✅ Done |
| 4 | Next.js frontend: auth pages, workspace dashboard | ✅ Done |
| 5 | Kanban board with drag-and-drop | ✅ Done |
| 6 | Real-time sync with Socket.IO | ✅ Done |
| 7 | Redis: presence, caching, rate limiting, multi-instance scaling | ✅ Done |
| 8 | Background jobs with BullMQ | ✅ Done |
| 9 | E2E tests, CI, UI polish | ✅ Done |
| 10 | Deployment, load testing, documentation | ✅ Done |
