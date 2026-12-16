# Coorpus

NOTE: The name `Coorpus` is temporary.

## PRD

The product requirements document is at [docs/prd.md](docs/prd.md).

Read it before planning or implementing any feature. When the PRD does not
answer a question, ask instead of inventing a requirement.

It is the source of truth for scope, but it is not finished:
- It describes only the current stage of the project, not the final application.
- `NOTE:` comments mark information or decisions left to later stages.

## Stack

Settled. Do not substitute a library without asking.

### Client

| Need                | Tool                                  |
|---------------------|---------------------------------------|
| UI                  | React, TypeScript, Vite               |
| Desktop and Android | Tauri 2                               |
| Routing             | TanStack Router                       |
| Server state        | TanStack Query                        |
| Styling             | CSS Modules over `tokens.css`         |
| Component behaviour | Radix                                 |
| Forms               | React Hook Form with the Zod resolver |
| Translations        | Lingui                                |
| Client UI state     | Plain React state                     |

### Server

| Need           | Tool                                                  |
|----------------|-------------------------------------------------------|
| Framework      | NestJS on Express                                     |
| Database       | PostgreSQL, Prisma                                    |
| API            | REST, OpenAPI through `nestjs-zod`                    |
| Authentication | Own, on `@nestjs/passport`; access and refresh tokens |
| File storage   | Local disk behind a `FileStorage` interface           |
| Email          | nodemailer, Mailpit, Resend                           |

### Shared

| Need            | Tool                                     |
|-----------------|------------------------------------------|
| Repository      | Monorepo, pnpm workspaces, Turborepo     |
| API contract    | Zod                                      |
| Lint and format | ESLint, Prettier                         |
| Tests           | Vitest; Supertest                        |
| Local services  | Docker Compose: PostgreSQL, Mailpit, API |
| Production      | Docker Compose: PostgreSQL, API, Caddy   |

## Structure

```
apps/
  web/         React client
  api/         NestJS; src/features holds one folder per feature,
               prisma/ the schema, migrations and seed
  native/      Tauri shell for desktop and Android
packages/
  prisma-client/ Generated Prisma client, not committed
  rest-contract/ Zod schemas shared by web and api
  eslint-config/
  tsconfig/
docs/
```
