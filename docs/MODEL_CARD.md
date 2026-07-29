# Model / system card

## What the model is asked to do, and what it is never asked to do

ScopeSignal calls a language model for exactly three narrow, schema-constrained tasks:

1. **Extraction** — propose candidate requirement nodes/edges from a source document, each with a
   verbatim quote and offsets (`packages/models/src/anthropic/prompts.ts`,
   `extractionSystemPrompt`).
2. **Classification** — given a change request and the approved baseline's node summaries,
   propose per-dimension assessments (matches an approved node? conflicts with an exclusion? uses
   an undefined term?), never a final label.
3. **Artifact drafting** — given a classification label and affected nodes, draft a
   confirmation/clarification/change-request summary with no price, legal, staffing, or schedule
   commitment fields in its output schema.

The model is never given tool access, never asked for a final approval/rejection decision, and
never asked to produce legal interpretation, pricing, or schedule commitments — those fields do
not exist in its output schemas (`packages/models/src/anthropic/schemas.ts`), so there is nothing
for it to fill in even if a document's text tries to solicit one.

## Two provider implementations behind one contract

|                    | `FixtureModelProvider`                                                                                 | `AnthropicModelProvider`                               |
| ------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| When active        | `ANTHROPIC_API_KEY` unset (this session's default)                                                     | `ANTHROPIC_API_KEY` set                                |
| Extraction         | Deterministic marker-based parsing (`Deliverable:`, `Owner:`, etc. — see `fixtures/README.md`)         | Schema-constrained call to the configured Claude model |
| Classification     | Keyword-overlap heuristic (`packages/models/src/fixture/classify.ts`)                                  | Schema-constrained call to the configured Claude model |
| Labeled in product | Yes — a "fixture mode" pill on every classification screen and in every API response (`isFixtureMode`) | N/A (no pill shown)                                    |
| Contract           | Identical `ExtractionProposal` / `ClassificationProposal` / `ArtifactProposal` TypeScript+Zod shapes   | Identical                                              |

Both implement the same `ModelProvider` interface (`packages/models/src/types.ts`); switching is a
one-line environment change, not a rewrite (`packages/models/src/create-provider.ts`).

## Live-mode model identity

- Provider: Anthropic Messages API via `@anthropic-ai/sdk@0.112.4`.
- Default model id: `claude-sonnet-5` (current Claude 5-family model in this environment),
  overridable via `ANTHROPIC_MODEL`.
- Not yet exercised live in this build session — no `ANTHROPIC_API_KEY` was present. See
  `docs/INTEGRATIONS.md` for the exact smoke test to run once a key is available.

## Deterministic policy sits outside the model

The model's proposals are advisory. `@scopesignal/classification`'s `applyChangePolicy` (not the
model) makes the final `included` / `ambiguous` / `out_of_baseline` call, with a fixed precedence:
an evidenced exclusion conflict outranks everything, any ambiguous dimension forces abstention,
any evidenced "new" dimension forces out-of-baseline, and only when every dimension resolves
`included` does the whole request classify as `included`. This means a model cannot talk its way
into an `included` verdict without the deterministic policy independently verifying a matching
approved node and a real evidence citation.

## Known weaknesses of fixture mode (measured, not hidden)

The 50-case evaluation (`eval/report/summary.md`) surfaces two concrete, honest limitations of the
deterministic fixture heuristic, not swept under the rug:

- It matches on the _deliverable's own label text_, not its linked acceptance test — a request
  phrased at the acceptance-test level ("does the site pass the Lighthouse check?") can be missed.
- Exclusion clauses that share vocabulary with their own deliverable (e.g. "sync" and "analytics"
  appearing in both a sync deliverable and its "no bidirectional sync" exclusion) can produce a
  false conflict signal, because the heuristic has no semantic understanding of directionality.

Both are expected to improve materially under the live Anthropic adapter, which is the point of
keeping the two providers behind one contract rather than only ever building the fixture.

## Attribution

- Anthropic Claude (Sonnet 5) — https://www.anthropic.com
- `@anthropic-ai/sdk` — Anthropic, MIT license
- `pdf-parse` — Mehmet Kozan, MIT license
- All other dependencies per `pnpm-lock.yaml`; no proprietary or unlicensed third-party model
  weights are bundled in this repository.
