# The API and the worker as ONE container image; only the start command differs:
#   API:    node dist/index.js   (the default below)
#   worker: node dist/worker.js
# Build it from the REPO ROOT (the npm workspace needs the root package.json and lockfile):
#   docker build -f apps/server/Dockerfile -t syncspace-server .

# ─── Stage 1: install everything and compile TypeScript ───
FROM node:24-slim AS build
# Prisma's migration engine checks which OpenSSL the system has.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Package files first, so Docker reuses the installed packages when only code changes.
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --workspace @syncspace/server

COPY apps/server apps/server
# Generate the Prisma client (it isn't in Git), then compile src/ to dist/.
RUN npm run db:generate -w @syncspace/server && npm run build -w @syncspace/server

# ─── Stage 2: what actually runs ───
# Production packages only (no TypeScript, Vitest, ...) and the compiled code.
FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# NPM_CONFIG_UPDATE_NOTIFIER: `npm run db:deploy` would otherwise print "new npm version
# available" into the deploy logs every time.
ENV NODE_ENV=production \
    NPM_CONFIG_UPDATE_NOTIFIER=false

COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --omit=dev --workspace @syncspace/server && npm cache clean --force

COPY --from=build /app/apps/server/dist apps/server/dist
# For `npm run db:deploy` (prisma migrate deploy), which Railway runs before each deploy.
COPY apps/server/prisma apps/server/prisma
COPY apps/server/prisma7.config.ts apps/server/

WORKDIR /app/apps/server
# Don't run as root inside the container.
USER node
EXPOSE 4000
CMD ["node", "dist/index.js"]
