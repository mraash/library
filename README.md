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

## Production

`compose.prod.yaml` runs three containers on one server:

- `caddy` — the only service published to the internet, on ports 80 and 443.
  It serves the built client on `WEB_DOMAIN`, proxies `API_DOMAIN` to the API,
  and obtains and renews a Let's Encrypt certificate for both domains.
  Built from [docker/caddy/Dockerfile](docker/caddy/Dockerfile) with
  [docker/caddy/Caddyfile](docker/caddy/Caddyfile).
- `api` — the NestJS API, reachable only from Caddy over the Compose network.
- `postgres` — the database, reachable only from the API.

Uploaded files live in the `file-storage` volume, the database in
`postgres-data`, and Caddy's certificates in `caddy-data`.

### Before the first deploy

- A server with Docker and Docker Compose, ports 80 and 443 open.
- DNS: an `A` (and, with IPv6, `AAAA`) record for both `WEB_DOMAIN` and
  `API_DOMAIN` pointing at the server. Caddy asks for the certificates on its
  first start, so the records have to resolve by then.
- Resend: the sending domain verified, and an API key.
- Google Cloud console: an OAuth 2.0 client of type "Web application" with
  `https://<API_DOMAIN>/auth/google/callback` as an authorised redirect URI,
  and the OAuth consent screen published, so that not only test users can
  sign in.

### Production `.env`

The server keeps its own root `.env`, filled from `.env.example` with these
changes:

| Variable                                              | Value                                                     |
| ----------------------------------------------------- | --------------------------------------------------------- |
| `WEB_DOMAIN`, `API_DOMAIN`                            | The two domains, e.g. `example.com` and `api.example.com` |
| `WEB_ORIGIN`                                          | `https://<WEB_DOMAIN>`                                    |
| `CLIENT_API_URL`                                      | `https://<API_DOMAIN>`                                    |
| `POSTGRES_PASSWORD`                                   | A new random value                                        |
| `JWT_ACCESS_SECRET`                                   | A new value from `openssl rand -base64 48`                |
| `MAIL_*`                                              | Resend, as the comment in `.env.example` lists            |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`            | From the OAuth client                                     |
| `GOOGLE_CALLBACK_URL`                                 | `https://<API_DOMAIN>/auth/google/callback`               |
| `GOOGLE_*_URL`, `MOCK_GOOGLE_OAUTH_PORT`, `MAILPIT_*` | Removed                                                   |

The API container overrides `DATABASE_URL`, `FILE_STORAGE_ROOT` and
`TRUST_PROXY_HOPS` itself. `CLIENT_API_URL` is written into the client when
the `caddy` image is built, so changing it takes a rebuild.

### Deploy

The images are built on the server from the checked-out repository. The first
deploy and every later one are the same steps:

```bash
git pull
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml exec -w /app api \
    pnpm --filter @coorpus/api db:deploy
```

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
