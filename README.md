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
pnpm db:seed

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
| `pnpm db:seed`    | Seeds the database              |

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

## Temporary skeleton feature

`HelloMessage` — the model, the `hello` feature in both apps and the shared
schema — exists only to prove that the database, the API and the client are
wired together. Remove it once real features land.
