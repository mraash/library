# Coorpus

Personal catalog for learning resources. See [docs/prd.md](docs/prd.md) for the
product requirements.

## Requirements

- Node.js `^20.19.0 || >=22.12.0`
- pnpm 12 (the version is pinned in `devEngines`)
- Docker with Compose

## Local setup

```bash
cp .env.example .env

pnpm install
docker compose up -d

pnpm db:migrate

pnpm dev
```

The client runs on `http://localhost:5173`, the API on the port set by
`API_PORT` (`3000` by default). One `.env` at the repository root feeds
everything: Docker Compose reads it directly, the API through `@nestjs/config`,
Prisma through `dotenv`, and Vite through `envDir` (only `CLIENT_`-prefixed
variables reach the browser).

Outside production the API also serves its OpenAPI document at `/api-docs`,
with the raw JSON at `/api-docs-json`. Both are generated from the same Zod
schemas in `@coorpus/rest-contract` that the client validates against, so the
document cannot drift from the contract.

## Commands

All commands run from the repository root and go through Turborepo.

| Command             | What it does                              |
| ------------------- | ----------------------------------------- |
| `pnpm dev`          | Runs every package's dev task in parallel |
| `pnpm build`        | Builds every package in dependency order  |
| `pnpm typecheck`    | Runs TypeScript over every package        |
| `pnpm lint`         | Runs ESLint over every package            |
| `pnpm format`       | Formats the repository with Prettier      |
| `pnpm format:check` | Fails when formatting is not applied      |

Database tasks belong to the API package:

| Command           | What it does                    |
| ----------------- | ------------------------------- |
| `pnpm db:migrate` | Creates and applies a migration |
| `pnpm db:deploy`  | Applies migrations              |

`prisma generate` runs on its own: `db:generate` belongs to
`packages/prisma-client` and is a Turborepo task that `build`, `dev`, `lint`
and `typecheck` depend on, so a fresh clone never builds against a missing
client.

## Structure

```
apps/
  api/            NestJS; src/features holds one folder per feature,
                  prisma/ holds the schema, migrations and seed
  web/            React client
packages/
  prisma-client/  Generated Prisma client, not committed
  rest-contract/  Zod schemas shared by web and api
  eslint-config/  Flat ESLint profiles: base, nest, react
  tsconfig/       Shared TypeScript profiles
docs/
```

## Production stack

`compose.prod.yaml` runs PostgreSQL, Mailpit and the API as containers. The
client is not served by it yet: `apps/web` builds to static files, and what
serves them in production is still undecided.

```bash
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml exec -w /app api \
    pnpm --filter @coorpus/api db:deploy
```

On a server the same root `.env` carries the production values; the API
container overrides `DATABASE_URL` so it reaches PostgreSQL over the Compose
network instead of `localhost`.

## Cover images

The cover image is read from an e-book's file when the file is uploaded.
E-books uploaded before that have no cover until `covers:extract` reads them.
It runs over the built API and may be run again at any time:

```bash
# Locally
pnpm build
pnpm --filter @coorpus/api covers:extract

# In the production stack
docker compose -f compose.prod.yaml exec -w /app api \
    pnpm --filter @coorpus/api covers:extract
```

## Book addresses

A book's page is addressed by a slug made from its title. E-books created
before slugs existed have their id as the slug until `slugs:generate` makes
one from each title. It runs over the built API and may be run again at any
time:

```bash
# Locally
pnpm build
pnpm --filter @coorpus/api slugs:generate

# In the production stack
docker compose -f compose.prod.yaml exec -w /app api \
    pnpm --filter @coorpus/api slugs:generate
```

## Authentication

The client is an authentication shell: the screens of E-01 built from the
design, and behind `/` a placeholder that shows who is signed in and lets them
sign out. The catalog does not exist yet.

Sign up, log in, email confirmation and password reset work out of the box
once `.env` is filled from `.env.example`. Two values need attention:

- `JWT_ACCESS_SECRET` — any 32 characters or more, different per environment.
  `openssl rand -base64 48` produces one.
- `GOOGLE_*` — locally, "Continue with Google" goes to a mock OAuth server
  that Docker Compose runs (see below), so no Google credentials are needed.
  In production, remove the three `GOOGLE_*_URL` variables and fill
  `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` from an OAuth 2.0 client in the
  Google Cloud console, with `GOOGLE_CALLBACK_URL` registered there as an
  authorised redirect URI.

Every email goes to Mailpit, whose inbox is at `http://localhost:8025` (or
`MAILPIT_UI_PORT`). Nothing leaves the machine.

Google sign-in goes to `mock-oauth2-server`, on `http://localhost:8090` (or
`MOCK_GOOGLE_OAUTH_PORT`), with its login page replaced by
[docker/mock-google-oauth/login.html](docker/mock-google-oauth/login.html).
It asks for what Google would report: the email, whether Google verified it,
and the Google account id. The id is made from the email when left empty, so
the same email signs in as the same Google account; give another id to act as
a second Google account with the same address. Nothing reaches Google.

Sessions are a short-lived access token, sent as a bearer token, and an opaque
refresh token the client keeps in `localStorage`. Refreshing revokes the token
it was given and issues a new one; presenting a revoked token ends every
session of that user.
