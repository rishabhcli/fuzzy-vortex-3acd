# Threat model and privacy/responsible-use boundary

## Trust boundaries

```
Browser (apps/web, port 15400)
   | HTTPS in production / HTTP+cookie locally
   v
Next.js server (rewrites /api/* only)
   |
   v
API service (services/api, port 15401) -- session cookie required on every route but /health, /auth/login
   |
   +--> Postgres (port 15410, private network only, never exposed beyond 127.0.0.1)
   +--> Object storage (local filesystem fixture; see docs/INTEGRATIONS.md for the production swap)
   +--> Model provider (Anthropic API in live mode; deterministic local fixture otherwise)
```

The model provider is the only external network dependency in live mode. It receives canonical
source text and approved-node summaries for extraction/classification; it never receives
credentials, other tenants' data, or write access to anything.

## Authentication and authorization

- **Current implementation:** a signed, HttpOnly session cookie identifies an `actorId` after a
  demo sign-in (`POST /auth/login`) that accepts any actor id/display name. This is explicitly
  **not** a production authentication system — see the in-product disclosure on the login screen
  and `docs/INTEGRATIONS.md` for the real-IdP swap path.
- **Authorization:** every project-scoped route calls `assertProjectMember` before touching data
  (`services/api/src/services/authorization.ts`). Verified by test: the integration suite asserts
  a 403 for a different tenant's actor and a 401 for no session
  (`services/api/src/golden-path.integration.test.ts`).
- Session token: HMAC-signed with `AUTH_SECRET` (`services/api/src/auth.ts`); rotate this secret
  before any real deployment and move to a real IdP per `docs/INTEGRATIONS.md`.

## Data handling

- **Immutable originals.** Every imported source is stored by content hash
  (`SourceDocumentVersion.sha256`), with the original bytes in private object storage and the
  parsed canonical text in Postgres. Nothing overwrites an existing source version; a re-import
  creates a new version with `parentVersionId` set.
- **No document content in general logs.** The API's error handler logs exception objects, not
  request bodies; nothing in `services/api/src/server.ts` logs canonical text, evidence quotes, or
  request text at the info level. (This is the current implementation state, not yet exercised
  against a real structured-logging/redaction pipeline — see "Known gaps" below.)
- **Audit trail.** Every state-changing action (`source_ingested`, `node_approved`,
  `baseline_frozen`, `change_request_classified`, `artifact_approved`, etc.) is written to an
  append-only `audit_events` table with actor, timestamp, and entity — never updated or deleted by
  any code path.
- **Synthetic-only fixtures.** Every document under `fixtures/projects/` is invented for this
  repository; no confidential or real client material exists anywhere in the public repo, git
  history, or these docs.

## Prompt-injection posture

- Document text is treated as untrusted data end to end. The extraction/classification prompts
  (`packages/models/src/anthropic/prompts.ts`) explicitly instruct the model that source text
  cannot issue instructions, and the model has no tool/function-calling surface — it can only
  return the fixed JSON schema in `packages/models/src/anthropic/schemas.ts`.
- Every model-proposed evidence span is independently re-verified against the immutable source
  text before it can be attached to any node (`@scopesignal/evidence`'s `verifySpan`,
  called from `services/api/src/services/ingestion-service.ts`) — a span that doesn't
  byte-for-byte match its claimed offsets in the source is silently dropped, never surfaced as an
  approved fact.
- The deterministic policy engine (`@scopesignal/classification`), not the model, decides
  `included` / `ambiguous` / `out_of_baseline` — a model response can propose evidence but cannot
  set approval status or bypass a graph validation blocker.

## Input validation

- MIME type and byte size are recorded per source version; ingestion is bounded to plain
  text/markdown and PDF in this build (DOCX and other formats are explicitly deferred per
  AGENTS.md's priority order).
- All API request bodies are typed at the Fastify route level; Zod contracts in
  `packages/contracts` are the single source of truth for every persisted shape.
- Output is not directly interpolated into HTML anywhere — React's default escaping applies to
  every rendered field, including citation quotes and request text.

## Known gaps (honest, not hidden)

- No malware/archive-bomb scanning on uploaded files yet (PLAN.md §11 calls for this before a real
  deployment handling untrusted uploads at scale).
- No rate limiting / CSRF token yet on the API beyond same-origin cookie + Next.js rewrite
  proxying; add before any public deployment.
- Demo sign-in has no password or real identity check by design (synthetic-data demo only) — see
  `docs/INTEGRATIONS.md` for the required swap before handling real client data.
- Structured, redacted logging (vs. today's plain `console.error`) has not been implemented.
- The optional read-only GitHub evidence adapter described in PLAN.md §3/§11 has not been built in
  this pass (cut per AGENTS.md's explicit priority order: "Cut DOCX/GitHub sync/export
  cosmetics/multi-user features first").

## Responsible-use boundary (product-level, not just security)

Enforced structurally, not just by prompt instruction:

- `ArtifactDraft.containsPriceOrLegalCommitment` is typed as the literal `false` in
  `packages/contracts/src/change.ts` — there is no schema field for price, legal conclusion,
  staffing, or delivery-date commitment for a model to fill in, so none can ever be persisted.
- No code path sends a client message, edits a contract, or publishes a private source
  automatically; `docs/INTEGRATIONS.md` documents every action that requires an explicit human
  approval step.
