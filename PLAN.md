# ScopeSignal Technical Plan

## 1. Acceptance statement

Ship a deployed AI product that ingests versioned project sources, constructs a human-approved evidence-backed requirements graph, freezes a baseline, and analyzes later requests as included/ambiguous/out-of-baseline with valid citations, affected requirements, and an editable change artifact. The system must outperform direct document chat/keyword baselines on a frozen 50-case set while maintaining a low unsupported-claim rate.

## 2. Scope

### Must ship

- PDF/text/email-like source import with immutable versions/hashes;
- schema-constrained requirement/relationship extraction with exact citations;
- source review and field/edge accept/edit/reject;
- graph validation for missing/contradictory/orphan/cycle conditions;
- immutable approved baseline and diff/version history;
- three-state change analysis with abstention and citations;
- ranked clarification and editable change-request/revised-test draft;
- audit/correction/regression workflow;
- 50-case evaluation and three practitioner usability sessions;
- public repo, working deployment, up-to-five-minute demo, up-to-ten-slide deck.

### Should ship

- DOCX support if reliable;
- read-only GitHub issue/PR/commit evidence adapter;
- export Markdown/PDF/JSON;
- project template for terminology/classification rules.

### Deferred

- legal advice, contract redlining/signing, pricing/effort estimates without explicit supplied rules, automatic email/send, CRM/project-management writes, autonomous baseline changes.

## 3. Repository layout

```text
apps/web/                       project/source/graph/change/approval UI
services/api/                   auth, ingestion, extraction, analysis
services/jobs/                  async parsing/model/evaluation work
packages/contracts/             versioned source/graph/baseline/change schemas
packages/ingestion/             PDF/DOCX/text parsing and span maps
packages/evidence/              quote/offset/source-version validation
packages/graph/                 invariants, conflicts, missing-requirement rules
packages/classification/        baseline comparison and final policy
packages/models/                provider adapters/prompts/output guards
packages/export/                change request, Markdown/PDF/JSON
packages/github-evidence/       optional read-only source adapter
fixtures/projects/              five synthetic project corpora
eval/                           50 gold changes, baselines, reports
docs/                           threat model, model card, demo, deck, submission
```

Use TypeScript strict mode, pnpm, Next.js, server-side model access, Zod/JSON Schema, PostgreSQL with migrations, private object storage, a bounded queue, Vitest, Playwright, axe, and deterministic evaluation scripts.

## 4. Source ingestion and span model

### Source version

`SourceDocumentVersion` records project/source ID, type, title, original filename, SHA-256, MIME, bytes, parser/version, imported time/actor, parent version, page/paragraph map, extraction quality warnings, and private object key. Originals are immutable.

### Canonical text/span

Normalize without losing traceability. Each canonical block maps offsets to page, paragraph, table cell, or message header/body. An `EvidenceSpan` includes source-version ID, canonical start/end, exact quote, locator, and quote hash. UI highlights the original/rendered page where feasible.

PDF parsing must retain page/block order and flag OCR/image pages. DOCX/table handling is allowed only if mapping is reliable. A failed/low-quality parse blocks confident baseline completion until reviewed.

## 5. Graph schema

```ts
type RequirementNode = {
  id: string;
  kind:
    | "deliverable"
    | "acceptance_test"
    | "owner"
    | "dependency"
    | "assumption"
    | "exclusion"
    | "definition"
    | "date"
    | "constraint";
  value: unknown;
  status: "proposed" | "approved" | "rejected" | "superseded";
  evidenceIds: string[];
  source: "model" | "human" | "import";
  version: number;
};

type RequirementEdge = {
  id: string;
  from: string;
  relation:
    | "has_test"
    | "owned_by"
    | "depends_on"
    | "assumes"
    | "excluded_by"
    | "defines"
    | "constrained_by";
  to: string;
  status: NodeStatus;
  evidenceIds: string[];
};
```

Every approved model-derived node/edge has at least one valid evidence span unless explicitly marked human-supplied with actor/time. Dates/quantities retain raw text and normalized value with timezone/unit uncertainty.

## 6. Extraction pipeline

1. Parse source and estimate quality/coverage.
2. Chunk by semantic/document boundaries with overlap and stable block IDs.
3. Extract candidate nodes using schema-constrained output with exact quotes/block IDs.
4. Resolve spans deterministically; reject nonexistent/ambiguous quotes.
5. Generate candidate edges only among existing node IDs.
6. Deduplicate/merge proposals using deterministic keys plus human review.
7. Run graph invariants and missing/contradiction rules.
8. Present review queue; no proposal is approved automatically in MVP.

Model prompt forbids legal interpretation, invented acceptance tests/owners/dates, and instructions embedded in documents. A document can contain prompt injection; it remains quoted data.

## 7. Deterministic graph validation

Rules include:

- every deliverable should have acceptance test or explicit missing warning;
- acceptance test must link to a deliverable and be testable enough under simple criteria;
- no dependency cycles without explicit explanation;
- dates/quantities/definitions with same subject but conflicting values are surfaced;
- owner must be sourced or human assigned;
- exclusion cannot be silently overridden by a later proposed node;
- source-version evidence must belong to project/baseline candidate;
- no dangling/superseded relation;
- critical undefined terms and “reasonable/as needed/basic” language receive clarification warnings.

Rules produce finding ID/severity/evidence and can block baseline freeze. Models may explain but cannot waive blockers.

## 8. Baseline model

A `BaselineVersion` is immutable: approved node/edge version IDs, source-version hashes, validation result, unresolved warnings/acknowledgments, actor/time, and parent baseline. Freeze requires human approval and exact diff preview. New source imports do not mutate an existing baseline; they create proposals for a successor.

Corrections create new node versions and a regression fixture when appropriate. Audit preserves original model proposal, validation, reviewer action, and resulting baseline.

## 9. Change request analysis

### Input

New request source/text, selected frozen baseline, optional human context, and organization rules. Extract requested capabilities, actors, integrations, nonfunctional thresholds, dates, deliverables, and acceptance obligations with spans.

### Candidate evidence

Retrieve approved graph nodes plus relevant source spans by lexical/embedding search, but validate all IDs and source versions. Include exclusions/definitions/dependencies, not only similar deliverables.

### Policy

The model proposes matches/differences and cited reasoning in a schema. Deterministic final policy:

- `included` only if each material requested dimension is entailed by approved nodes/tests and no conflict/exclusion/missing critical evidence;
- `out_of_baseline` if one or more material dimensions is demonstrably new/conflicting, with cited baseline comparison;
- `ambiguous` for incomplete evidence, undefined terms, multiple plausible mappings, contradictions, or low confidence.

No numeric confidence alone can override a policy blocker. Output includes material dimensions, affected nodes, evidence, missing facts, classification, reason codes, and top clarification.

## 10. Artifact drafting

After analysis, draft one of:

- confirmation of included work with cited acceptance test;
- clarification note listing one-to-three decisions;
- change-request draft with request summary, baseline comparison, affected deliverables/dependencies, proposed revised acceptance tests, open decisions, rollback/version note.

Do not generate legal conclusions, price, schedule commitment, staffing commitment, or client blame. If organization supplies explicit pricing/effort formulas later, those remain deterministic inputs and human-approved. No automatic send or contract mutation.

## 11. Security and privacy

- Authentication and tenant/project authorization on every source/graph/export.
- Private encrypted object storage; short-lived signed access; deletion/retention.
- Server-side model keys and provider privacy/retention documentation.
- No document content in general logs/analytics; redacted run IDs/metrics.
- MIME/magic/size/page/archive-bomb validation; malware scan where appropriate.
- Document prompt injection treated as data; model has no arbitrary tools.
- Escape source/model text; strict CSP/CSRF/rate limits.
- Optional GitHub adapter is read-only, allowlisted repository/ref, and records commit evidence.
- Synthetic fixtures only in public repo.

## 12. Evaluation dataset

Five synthetic projects each include baseline sources and ten later requests, balanced across three labels and edge cases. Gold includes label, material dimensions, affected node IDs, evidence spans, exclusions/conflicts, and acceptable clarifications. Use double review and adjudication where possible; publish rubric and class support.

Baselines:

- keyword/BM25 closest-clause classification;
- direct LLM chat over retrieved documents without graph/validator/baseline policy.

Metrics:

- per-class precision/recall/F1 and confusion;
- evidence retrieval recall@k;
- citation validity/coverage;
- unsupported material claim rate;
- affected-node recall;
- contradiction/missing-test recall;
- abstention/coverage and calibration;
- latency/cost;
- corrections per analysis and decision time in user tasks.

Freeze evaluation cases before final prompt tuning. Every high-confidence error gets analysis and a regression test only in the next version, not silently moved into train/development.

## 13. Practitioner evaluation

Conduct three consented sessions with agency/project practitioners, including at least one active role if available. Use synthetic project documents. Tasks: review extracted baseline, classify SSO change, correct evidence, approve/edit artifact. Record time, errors, trust/evidence comprehension, objection, and change made. Do not claim revenue/margin savings from this formative sample.

## 14. Release gates

- Every approved model-derived graph fact and every classification claim has valid evidence.
- Frozen 50-case classifier materially beats direct-chat/keyword baselines on supported metrics or the limitation is clear.
- Unsupported material claim rate meets a strict target and is shown, not hidden.
- `included` precision is prioritized; uncertain cases abstain.
- Baseline cannot change without approval/diff/audit.
- No price/legal/schedule/send action exists without explicit future rules and approval.
- Three practitioner tasks and correction regressions documented.
- Clean setup/deployment/public repo/video/deck work.

## 15. Milestones, demo, deck, and risks

M0: five-project schema/gold seed and one parsed source. M1: extraction/evidence/review/baseline vertical slice. M2: change classification/policy/artifact/audit. M3: 50-case baselines/eval/usability/security/accessibility. M4: deployment, up-to-five-minute demo, ten-slide deck, public repo/link verification.

Demo 3:30–4:30: import/review source (35s), graph/freeze baseline (35s), SSO request (20s), cited out-of-baseline analysis and affected tests (45s), edit/approve change artifact/baseline v2 (35s), direct-chat baseline comparison/evaluation/limits (30s).

Ten-slide maximum deck: title; problem; user/workflow; why chat fails; product demo; architecture/trust boundary; evaluation; user feedback/impact; responsible limits; roadmap/ask. Verify current form limits.

Risks: PDF span errors → plain-text/PDF bounded support and quality gate; ambiguous gold labels → double review/adjudication; confidentiality → synthetic demo/private storage; wrapper perception → lead with graph/validators/versioning/eval; scope → cut DOCX/GitHub/export polish before evidence, baseline, policy, evaluation.

## 16. Actual completion state (dated 2026-07-22)

Written after implementation, without deleting the plan above, per this project's own
documentation standard (docs must reflect what shipped, not just what was planned).

**Done, verified by actually running the commands (not inferred from reading code):**

- M0–M2 in full: schema/contracts (`packages/contracts`), ingestion with real PDF/text/email
  parsing and span maps (`packages/ingestion`), independent evidence verification
  (`packages/evidence`), deterministic graph invariants (`packages/graph`), the deterministic
  change-classification policy and both frozen baselines (`packages/classification`), the fixture
  and Anthropic model providers behind one contract (`packages/models`), the full API service with
  real Postgres persistence and migrations (`services/api`), and the full Next.js UI
  (`apps/web`) — all wired together and exercised end to end via `services/api/src/golden-path.integration.test.ts`
  and `e2e/golden-path.spec.ts`.
- M3: a real 50-case evaluation (5 synthetic projects × 10 gold cases) ran against both baselines;
  results are committed in `eval/report/` and are **real measured numbers**, not authored:
  ScopeSignal 76% accuracy / 0.76 macro F1 vs. keyword-BM25 66% / 0.54 vs. direct-chat 60% / 0.54,
  0% unsupported grounding-claim rate. Unit (30), integration (6), E2E (1 full judge journey), and
  accessibility (3, including a real WCAG AA contrast fix) tests all pass; production build
  succeeds; clean-start smoke test performed twice from a fully torn-down Postgres container.
  Practitioner usability sessions are **not done** — protocol and instrumentation only (see
  `docs/PRACTITIONER_EVAL.md`); this requires real human participants an agent cannot supply.
- M4 (partial): demo video **is done** — real captured product footage, real
  `mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit` narration, original seeded music, real
  data-driven evaluation graphics, final MP4 validated against the required technical spec (see
  `demo/README.md`, `demo/final/METADATA.md`). The ten-slide deck is complete
  at `demo/deck/ScopeSignal-pitch-deck.pptx`, and the public repository plus
  unlisted video release are published. Public deployment was not performed.
  The actual hackathon submission was not performed because the July 29 live
  Rules page requires all submissions to be created during the hackathon
  period, while this repository predates both start dates currently shown
  across the conflicting overview and Rules pages.

**Cut, per this file's own §2 and AGENTS.md's priority order (not silently dropped — recorded
here as scope decisions):** DOCX support, the optional GitHub read-only evidence adapter,
export cosmetics beyond what the UI already renders, multi-user collaboration features.
