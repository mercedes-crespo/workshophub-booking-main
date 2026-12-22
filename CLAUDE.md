# CLAUDE.md — WorkshopHub

## Project Context

WorkshopHub is an internal training registration system (a baseline template for AI-assisted delivery training). Employees browse training sessions and register for them.

It is a pnpm monorepo with two workspace packages:

- `api/` (`@workshophub/api`): Express + TypeScript, with Prisma on SQLite
  - `src/routes/`: HTTP handlers
  - `src/services/`: business logic and database access
  - `src/lib/prisma.ts`: the shared Prisma client
  - `prisma/`: schema and seed script
  - `tests/unit/` (Prisma mocked) and `tests/integration/` (Supertest against a real database)
- `app/` (`@workshophub/app`): React 18 + TypeScript + Vite. It has no test suite, so `make test` covers only `api/`.

Dev ports are 5173 (frontend, which proxies `/api` and `/health`) and 3001 (API). The production container uses 8080, where the API also serves the built frontend.

### Architecture

- `api/src/app.ts` builds the Express app and is exported separately from `server.ts` so Supertest can import it. Routers: `/health`, `/api/training-sessions`, `/api/admin`. If `app/dist` exists, the app serves the static frontend with a `*` fallback to `index.html`.
- Layering: `routes/` → `services/trainingSessionService.ts` → `lib/prisma.ts`.
- In production, `docker-entrypoint.sh` runs `prisma db push` on every container start, so additive schema changes apply automatically.
- `api/src/routes/training-sessions.ts` and `routes/admin.ts` contain deliberately seeded security flaws (for example SQL injection through `$queryRawUnsafe` in `/search`, and stack traces in the 500 handler) for a later workshop. Do not copy these patterns, and do not fix them unless asked.

### Commands

Use the `Makefile` targets from the repo root:

| Command                                    | Purpose                                                  |
| ------------------------------------------ | -------------------------------------------------------- |
| `make setup`                               | Install dependencies, push the schema, seed the database |
| `make dev`                                 | Start frontend and API                                   |
| `make test`                                | Run all API tests                                        |
| `make test-unit`                           | Run unit tests only, no database needed                  |
| `make lint`                                | Run ESLint on both packages                              |
| `make format-check`                        | Check Prettier formatting                                |
| `make build`                               | Build both packages                                      |
| `make seed`                                | Seed the database                                        |
| `make reset-db`                            | **Destructive:** wipe and re-seed the dev database       |
| `make smoke-test`                          | Smoke-test a running app                                 |
| `make security`                            | Run security checks                                      |
| `make reasons-lint`                        | Validate the REASONS files in `spdd/prompt/`             |
| `make prod-up` / `prod-down` / `prod-logs` | Manage the Docker production stack                       |

Run a single test from `api/`: `pnpm exec jest tests/unit/trainingSessionService.test.ts` or `pnpm exec jest -t "name pattern"`. Integration tests only: `pnpm run test:integration`.

Integration tests use the dev database by default. If they fail with database errors, the schema or seed data is probably missing; run `make setup` (or `make reset-db`).

After editing `api/prisma/schema.prisma`, run `pnpm exec prisma generate` and `pnpm exec prisma db push` from `api/`. The project has no migration files.

`hooks/pre-push` runs the checks before a push. The pre-commit hook (`.husky/pre-commit`) checks the branch name and runs the REASONS lint.

## Team Norms

The team norms are also recorded in `Agent.md`.

1. **No `any`.** This includes `as any`. Use explicit types, generics, or `unknown` with narrowing. ESLint only warns about `any` in `api/`, so a passing `make lint` does not prove compliance.
2. **No direct Prisma in routes.** Files in `api/src/routes/` must not import or call Prisma. Put database access in `api/src/services/`, using the shared client from `src/lib/prisma.ts`. Routes handle only input parsing, calling services, and HTTP responses.
   - `routes/admin.ts` and the `/search` handler in `routes/training-sessions.ts` currently break this rule. Do not copy them as patterns, and do not extend the violations.
3. **All code must pass `make test` and `make lint`.** Run both before calling work done. Fix the cause of a failure; do not skip tests or disable lint rules.
4. **All commits must start with `feat` | `fix` | `bug` | `chore`.**
5. **Test first (TDD).** Every new API behavior or bug fix starts with a failing test (red), then the minimal change to make it pass (green). Show the red run before implementing.

Branch names must match `wh-<string>-<string>`, such as `wh-2-session-registration`. The pre-commit hook rejects anything else, including commits on `main`.

## Workflow Tooling

- Jira keys are `WH-<n>` and branch names embed the key. Story exports go in `stories/`.
- `/kickoff WH-<n>` and the `commit` skill (a conventional commit with the Jira key, never pushes) are defined in `.claude/`.
- `.claude/settings.json` hooks: PreToolUse blocks pushes to `main`; PostToolUse auto-formats files after Write or Edit.
- `spdd/` holds REASONS-Canvas analysis and prompt documents. `make reasons-lint` validates the files in `spdd/prompt/`.
- `.mcp.json` configures the Trello MCP server.
- CI runs on GitHub Actions (`pr-check`, `security`, `build-and-prod`).

## MCP Permissions

<!-- PLACEHOLDER: to be defined by the team. -->

- TODO: allowed MCP servers and tools
- TODO: denied tools and scopes

## AGENT_BOUNDARY

Agents can open files inside this project and modify.
Agents need to ask human before appplying changes.
Agents must never shared credentials outside of this project.
