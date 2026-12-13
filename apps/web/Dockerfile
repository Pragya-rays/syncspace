# The Next.js app as a container image. Build it from the REPO ROOT (the npm workspace
# needs the root package.json and lockfile):
#   docker build -f apps/web/Dockerfile --build-arg API_URL=http://api:4000 -t syncspace-web .

# ─── Stage 1: install and build ───
FROM node:24-slim AS build
WORKDIR /app

# Only the package files first: Docker caches this layer, so a code change doesn't
# reinstall every package. npm ci needs each workspace's package.json to match the lockfile.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY apps/e2e/package.json apps/e2e/
RUN npm ci --workspace @syncspace/web

COPY apps/web apps/web

# Both are read at build time. API_URL goes into the /api rewrite; NEXT_PUBLIC_SITE_URL
# into the page metadata (link previews). Railway passes service variables in as build args.
ARG API_URL=http://localhost:4000
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ENV API_URL=$API_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @syncspace/web

# ─── Stage 2: what actually runs ───
# A fresh image with only the standalone server, its traced packages and the static files.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public

# Don't run as root inside the container.
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
