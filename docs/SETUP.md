# Setup, architecture, and operations

## Repository slug and port allocation

This repository (`fuzzy-vortex-3acd`) is assigned host port block **15400–15499**:

| Port  | Service                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------ |
| 15400 | Web app (Next.js) — primary product URL                                                                |
| 15401 | API service (Fastify)                                                                                  |
| 15410 | Postgres (Docker, host-mapped)                                                                         |
| 15420 | E2E/Playwright web instance (`next dev -p 15420`, separate from the interactive dev instance on 15400) |

All services bind to `127.0.0.1` only. Docker Compose sets `name: fuzzy-vortex-3acd` directly in
`docker-compose.yml`, and every container/network/volume is prefixed `fuzzy-vortex-3acd-*`.

## Clean installation

```bash
git clone <repo-url> fuzzy-vortex-3acd && cd fuzzy-vortex-3acd
cp .env.example .env                      # edit if you want a real ANTHROPIC_API_KEY
pnpm install --frozen-lockfile
docker compose up -d db                   # Postgres on 127.0.0.1:15410
pnpm --filter @scopesignal/api run db:migrate
pnpm --filter @scopesignal/api run start &   # API on 127.0.0.1:15401
pnpm --filter @scopesignal/web run dev &     # Web on 127.0.0.1:15400
```

Then open **http://127.0.0.1:15400**.

## Environment variables

See `.env.example` for the full reference; the load-bearing ones:

| Variable                   | Purpose                                                                 | Default                                                          |
| -------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`             | Postgres connection string                                              | `postgres://scopesignal:scopesignal@127.0.0.1:15410/scopesignal` |
| `API_PORT`                 | API service port, also read by the web app's rewrite target             | `15401`                                                          |
| `OBJECT_STORAGE_LOCAL_DIR` | Private local object storage root                                       | `.run/object-storage`                                            |
| `ANTHROPIC_API_KEY`        | Activates the live model provider when set (unset = fixture mode)       | unset                                                            |
| `ANTHROPIC_MODEL`          | Overrides the live model id                                             | `claude-sonnet-5`                                                |
| `AUTH_SECRET`              | HMAC key for the demo session cookie — **change before any shared use** | placeholder                                                      |
| `SESSION_COOKIE_NAME`      | Cookie name for the session                                             | `scopesignal_session`                                            |

## Architecture / data flow

```
apps/web (Next.js)              services/api (Fastify)
  Client components   -- /api/* -->  Route handlers
  fetch() with cookies              -- assertProjectMember (tenant auth)
                                     -- service layer:
                                          ingestion-service   -> @scopesignal/ingestion, @scopesignal/evidence
                                          graph-service       -> @scopesignal/graph
                                          baseline-service     -> @scopesignal/graph
                                          change-service       -> @scopesignal/classification, @scopesignal/models
                                          artifact-service
                                     -- Drizzle ORM -> Postgres
                                     -- ObjectStorage -> local filesystem (fixture) / S3 (production)
                                     -- ModelProvider -> Fixture or Anthropic
```

Packages (`packages/*`) are framework-agnostic and unit-tested independently of the API/DB:

- `contracts` — versioned Zod schemas (single source of truth for every persisted shape).
- `evidence` — span/quote verification against immutable source text.
- `ingestion` — plain-text/email/PDF parsing into canonical text + block map.
- `graph` — deterministic invariant rules (missing tests, cycles, conflicting values, etc.).
- `classification` — the deterministic included/ambiguous/out_of_baseline policy plus the two
  frozen evaluation baselines (keyword/BM25, direct-chat).
- `models` — the `ModelProvider` contract and its fixture/Anthropic implementations.

## Migrations, seed, and deterministic reset

```bash
pnpm --filter @scopesignal/api run db:generate   # regenerate drizzle SQL after a schema.ts change
pnpm --filter @scopesignal/api run db:migrate    # apply migrations (idempotent)
pnpm --filter @scopesignal/api run db:reset      # drop + recreate + re-migrate (local/demo only)
```

`db:reset` is also what `eval/run-eval.ts` and `e2e/global-setup.ts` call before every run, so the
evaluation and E2E judge journey always start from an identical, empty, migrated schema.

## Test, evaluation, and build commands

```bash
pnpm run lint            # eslint .
pnpm run format           # prettier --check .
pnpm run typecheck        # tsc --noEmit across every package
pnpm run test             # vitest unit project (packages/services logic, no DB)
pnpm run test:integration # vitest integration project (real Postgres, golden path + authz)
pnpm run test:e2e         # Playwright judge journey against a real browser + real servers
pnpm run test:a11y        # axe-core WCAG 2 A/AA checks on the same real pages
pnpm run eval             # 5-project / 50-case evaluation vs. keyword and direct-chat baselines
pnpm run build            # production build of every package + apps/web
```

All of the above were actually run in this build session; see the final report for their results.
