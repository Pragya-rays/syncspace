# All of SyncSpace in one image, for Render's free plan: the web app, the API and the worker
# run side by side in one container (deploy/render/start.mjs starts them). The separate
# images in apps/server and apps/web are the same builds, split for hosts that run each
# service on its own (Railway, docker-compose.prod.yml).
# Build it from the REPO ROOT:
#   docker build -f deploy/render/Dockerfile -t syncspace-render .

# ─── Server: production packages (also the base of the final image) ───
FROM node:24-slim AS base
# Prisma's migration engine checks which OpenSSL the system has.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
# Installed straight into /app/server, where they stay. (Moving them later would copy all of
# node_modules into a new layer and double the image's size.)
WORKDIR /app/server
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --omit=dev --workspace @syncspace/server && npm cache clean --force

# ─── Server: compile ───
FROM node:24-slim AS server-build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --workspace @syncspace/server
COPY apps/server apps/server
RUN npm run db:generate -w @syncspace/server && npm run build -w @syncspace/server

# ─── Web: compile ───
FROM node:24-slim AS web-build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --workspace @syncspace/web
COPY apps/web apps/web
# The API is in the same container. RENDER_EXTERNAL_URL is the site's https:// address;
# Render passes it in while building (and the other service variables, if asked for).
ARG RENDER_EXTERNAL_URL=http://localhost:3000
ENV API_URL=http://127.0.0.1:4000 \
    NEXT_PUBLIC_SITE_URL=$RENDER_EXTERNAL_URL \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @syncspace/web

# ─── What runs ───
FROM base
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false
# The server keeps the workspace layout: /app/server/node_modules, /app/server/apps/server.
COPY --from=server-build /app/apps/server/dist apps/server/dist
COPY apps/server/prisma apps/server/prisma
COPY apps/server/prisma7.config.ts apps/server/
# The web app's standalone build, with its own small node_modules.
COPY --from=web-build /app/apps/web/.next/standalone /app/web
COPY --from=web-build /app/apps/web/.next/static /app/web/apps/web/.next/static
COPY --from=web-build /app/apps/web/public /app/web/apps/web/public
COPY deploy/render/start.mjs /app/
WORKDIR /app

USER node
CMD ["node", "start.mjs"]
