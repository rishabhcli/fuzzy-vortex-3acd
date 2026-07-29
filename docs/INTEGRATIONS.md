# Production-vs-fixture integration matrix

| Integration                                                   | This build's state                                                                                                               | Fixture behavior                                                                                                                               | Activating the real thing                                                                                                                                                                                                                   |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Model provider** (extraction/classification/drafting)       | Fixture (no `ANTHROPIC_API_KEY` in this environment)                                                                             | Deterministic local heuristics behind the identical `ModelProvider` contract; every response carries `isFixtureMode: true`, shown as a UI pill | Set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) in `.env`. `createModelProvider()` (`packages/models/src/create-provider.ts`) switches automatically — no code change. Run the smoke test below once a key exists.               |
| **Authentication**                                            | Demo persona sign-in (`POST /auth/login` accepts any actor id)                                                                   | N/A — clearly labeled "Demo sign-in only" on the login screen                                                                                  | Replace `services/api/src/auth.ts` + the `/auth/login` route with a real IdP (OIDC/SAML) integration; keep the same `actorId`-in-signed-cookie contract so `assertProjectMember` and the audit trail need no changes.                       |
| **Object storage**                                            | `LocalObjectStorage` — private local filesystem under `.run/object-storage`                                                      | Fully functional for local/demo use, not encrypted at rest                                                                                     | Implement the same two-method `ObjectStorage` interface (`put`/`get`) against S3/GCS with server-side encryption and short-lived signed URLs; swap the single `createObjectStorage()` factory call in `services/api/src/object-storage.ts`. |
| **Database**                                                  | Real Postgres 16 (Docker), real migrations, real data — **not a fixture**                                                        | N/A                                                                                                                                            | Point `DATABASE_URL` at a managed Postgres instance for a real deployment; migrations already run via `drizzle-kit`.                                                                                                                        |
| **GitHub read-only evidence adapter** (PLAN.md "should ship") | Not built in this pass                                                                                                           | N/A                                                                                                                                            | Deferred per AGENTS.md's explicit priority order ("cut GitHub sync ... before evidence, baseline, policy, evaluation"). Contract shape would follow the same `EvidenceSpan`-producing pattern as source ingestion.                          |
| **Qwen3-TTS narration** (demo only, not the product)          | Real, if `mlx-audio` + the model are available on this Apple Silicon host — see `demo/README.md` for the actual run's provenance | N/A                                                                                                                                            | N/A — this is demo tooling, not a product integration.                                                                                                                                                                                      |

## Smoke test to run once `ANTHROPIC_API_KEY` is available

1. `export ANTHROPIC_API_KEY=...` (and optionally `ANTHROPIC_MODEL=...`) in `.env`.
2. Restart the API (`pnpm --filter @scopesignal/api run start`).
3. Re-run the golden path once by hand (import the `fixtures/projects/marketing-site/sow.txt`
   text, review, freeze, submit the SSO-style change request from any gold file) and confirm:
   - The classification response's `isFixtureMode` is `false` and the UI shows no "fixture mode"
     pill.
   - `modelVersion` in the response matches the configured Anthropic model id.
   - Citations still resolve to exact source spans (the same `verifySpan` check runs regardless of
     provider).
4. Re-run `pnpm run eval` and diff `eval/report/summary.md` against the fixture-mode run committed
   in this repository — expect the two known fixture weaknesses documented in
   `docs/MODEL_CARD.md` to improve.
5. Record the real run's numbers, model version, and date in a new dated section at the bottom of
   `eval/report/summary.md` — do not silently overwrite the fixture-mode baseline numbers.

This smoke test has not been run in this build session because no API key was present in the
environment (checked for the variable name only; its value was never inspected or logged).
