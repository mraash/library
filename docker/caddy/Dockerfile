# syntax=docker/dockerfile:1

# Builds the web client and serves it with Caddy, which also proxies the API.

FROM node:24-alpine AS base
RUN npm install --global pnpm@12.6.0
WORKDIR /app

FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/prisma-client/package.json packages/prisma-client/
COPY packages/rest-contract/package.json packages/rest-contract/
COPY packages/tsconfig/package.json packages/tsconfig/
RUN pnpm install --frozen-lockfile

FROM deps AS build
# Vite writes the API address into the built files, so it is fixed when the
# image is built, not when the container starts.
ARG CLIENT_API_URL
RUN test -n "$CLIENT_API_URL" \
    || { echo 'The CLIENT_API_URL build argument is required' >&2; exit 1; }
ENV CLIENT_API_URL=$CLIENT_API_URL
COPY . .
RUN pnpm exec turbo run build --filter=@coorpus/web...

FROM caddy:2-alpine AS runtime
COPY docker/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
