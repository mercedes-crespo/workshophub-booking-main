# CLAUDE.md — WorkshopHub

## Project Context

WorkshopHub is an internal training registration system. Employees browse training sessions and register for them.

It is a pnpm monorepo with two workspace packages:

- `api/` (`@workshophub/api`): Express + TypeScript, with Prisma on SQLite
  - `src/routes/`: HTTP handlers
  - `src/services/`: business logic and database access
  - `src/lib/prisma.ts`: the shared Prisma client
  - `prisma/`: schema and seed script
  - `tests/unit/` (Prisma mocked) and `tests/integration/` (Supertest against a real database)
- `app/` (`@workshophub/app`): React 18 + TypeScript + Vite. It has no test suite, so `make test` covers only `api/`.

Dev ports are 5173 (frontend, which proxies `/api` and `/health`) and 3001 (API). The production container uses 8080.

### Commands

Use the `Makefile` targets from the repo root:

| Command | Purpose |
|---|---|
| `make setup` | Install dependencies, push the schema, seed the database |
| `make dev` | Start frontend and API |
| `make test` | Run all API tests |
| `make test-unit` | Run unit tests only, no database needed |
| `make lint` | Run ESLint on both packages |
| `make format-check` | Check Prettier formatting |
| `make build` | Build both packages |
| `make reset-db` | **Destructive:** wipe and re-seed the dev database |

Integration tests use the dev database by default. If they fail with database errors, the schema or seed data is probably missing.

After editing `api/prisma/schema.prisma`, run `pnpm exec prisma generate` and `pnpm exec prisma db push` from `api/`. The project has no migration files.

## Team Norms

1. **No `any`.** This includes `as any`. Use explicit types, generics, or `unknown` with narrowing. ESLint only warns about `any` in `api/`, so a passing `make lint` does not prove compliance.
2. **No direct Prisma in routes.** Files in `api/src/routes/` must not import or call Prisma. Put database access in `api/src/services/`, using the shared client from `src/lib/prisma.ts`. Routes handle only input parsing, calling services, and HTTP responses.
   - `routes/admin.ts` and the `/search` handler in `routes/training-sessions.ts` currently break this rule. Do not copy them as patterns.
3. **All code must pass `make test` and `make lint`.** Run both before calling work done. Fix the cause of a failure; do not skip tests or disable lint rules.
4. **All commits must start with `feat` | `fix` | `bug` | `chore`.**

Branch names must match `wh-<string>-<string>`, such as `wh-2-session-registration`. The pre-commit hook rejects anything else, including commits on `main`.

## MCP Permissions

<!-- PLACEHOLDER: to be defined by the team. -->

- TODO: allowed MCP servers and tools
- TODO: denied tools and scopes

## AGENT_BOUNDARY

<!-- PLACEHOLDER: to be defined by the team. -->

Agents can open files inside this project and modify.
Agents need to ask human before appplying changes.
Agents must never shared credentials outside of this project.
