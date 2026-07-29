# ScopeSignal

ScopeSignal is a requirements compiler for project teams. It turns a statement of work, proposal, and follow-up emails into a versioned evidence graph linking each deliverable to acceptance tests, owner, dependency, assumption, and source citation. When a new request arrives, ScopeSignal classifies it as included, ambiguous, or out of the frozen baseline, cites the relevant clauses, and drafts the clarification or change-request artifacts a human can approve.

It is not a document chatbot and it does not replace contract or legal review. The product's value is a traceable decision workflow: every extracted fact points to an exact source span, deterministic validators expose missing acceptance criteria and contradictions, and corrections become regression tests.

## Hackathon target

ScopeSignal is built for the **AI Builders Hackathon 2026**: <https://ai-builders-hackathon-2026.devpost.com/>. It is deliberately more than an LLM wrapper: schema-constrained extraction, evidence spans, graph validation, baseline versioning, contradiction detection, human approval, and a labeled evaluation set form the core. The planned package includes a working AI product, public GitHub source/setup, a demonstration up to five minutes, and a deck up to ten slides.

## Problem

Small agencies and implementation teams lose margin and trust when ambiguous requirements turn into untracked commitments. A statement of work may say “basic authentication,” an email later mentions “SSO for all enterprise clients,” and a meeting note implies a new admin dashboard. Search finds words but does not establish:

- which source defines the approved baseline;
- whether a request maps to an existing deliverable/acceptance test;
- which assumptions and exclusions matter;
- which decisions changed after approval;
- what clarification or new acceptance criteria are required.

Generic chat-with-PDF tools produce fluent summaries but can omit clauses, invent certainty, and lose version history. ScopeSignal compiles documents into an inspectable model before answering change questions.

## Core workflow

1. Create a project and import a synthetic or consented SOW plus follow-up email/messages. ScopeSignal preserves immutable source versions and page/paragraph/character anchors.
2. AI extraction proposes deliverables, acceptance criteria, owners, dependencies, assumptions, exclusions, dates, and definitions. Every proposal requires one or more evidence spans.
3. Deterministic validators flag missing tests/owners, cycles, contradictory dates/quantities, orphan terms, invalid spans, and unsupported relations.
4. A human reviews and corrects proposals. Accepted nodes form baseline v1; rejected/corrected suggestions remain in the audit history.
5. A new request—“Add enterprise SSO before launch”—is compared with the frozen baseline and sources.
6. ScopeSignal returns `included`, `ambiguous`, or `out_of_baseline`, a confidence/abstention state, cited clauses, affected deliverables/tests/dependencies, and the top clarification.
7. The user approves a draft change request with revised acceptance tests and dependencies. Pricing, legal interpretation, commitment, and delivery dates remain human-only unless the organization supplies explicit deterministic rules.

## Requirements graph

```text
Source span -> Deliverable -> Acceptance test
                  |               |
                  v               v
               Owner          Evidence/result
                  |
           Dependency/Assumption/Exclusion
```

Every node has stable ID, status, version, evidence IDs, and provenance. Every edge has a typed relation and evidence. A baseline is an immutable set of approved node/edge versions plus source hashes.

## Classification policy

- **Included:** the request is directly entailed by an approved deliverable/acceptance criterion with valid citations and no conflicting exclusion.
- **Ambiguous:** evidence is missing, terms are undefined, sources conflict, or the request could reasonably map to several interpretations.
- **Out of baseline:** the request introduces a materially new capability, user group, integration, nonfunctional threshold, deadline, or acceptance obligation not present in the frozen baseline, with cited comparison.

The model proposes evidence and structured relations; deterministic rules enforce citation validity and baseline status. The product avoids “scope creep” blame language and frames decisions neutrally.

## Architecture

- Next.js/React interface for source review, graph, baseline, change analysis, and approval.
- Server-side document ingestion for PDF/DOCX/plain email with content hashes and page/paragraph/span mapping.
- Schema-constrained model adapters for extraction, candidate relation generation, and clarification/change-request wording.
- An evidence verifier checks exact source offsets, quotes, provenance, and source-version identity.
- A deterministic graph validator and change-policy engine produce blockers and final allowed states.
- PostgreSQL stores projects, immutable source/baseline versions, proposals, corrections, decisions, and audits; object storage holds original documents privately.
- Optional read-only GitHub adapter imports issue/commit/PR evidence into a distinct source type.

## Evaluation

The frozen benchmark contains 50 labeled change requests across five synthetic but realistic projects: marketing site, data integration, internal operations tool, mobile app, and analytics rollout. Gold evidence spans, affected requirements, and included/ambiguous/out-of-baseline labels are double-reviewed where possible.

Report:

- classification precision/recall/F1 by class;
- valid citation coverage and unsupported-claim rate;
- evidence retrieval recall;
- graph extraction field/relation accuracy;
- contradiction and missing-acceptance-test recall;
- calibration/abstention coverage;
- comparison with keyword search and direct document-chat baseline;
- correction load and decision time from three agency/project users, including at least one active practitioner if available.

Every corrected mistake becomes a named regression case.

## Demo

ScopeSignal imports a short SOW defining password login and excluding third-party identity systems. The graph shows deliverables and tests. After baseline approval, an email asks for enterprise SSO before launch. ScopeSignal cites the login clause and exclusion, classifies the request as out of baseline, identifies affected auth/testing/deployment dependencies, and drafts a neutral change request with revised acceptance tests—not a price or promise. The user edits/approves it, creating baseline v2. The demo closes with the 50-case results versus direct document chat.

## Safety and limitations

- Not legal advice or contract interpretation; source compilation and workflow support only.
- No automatic client message, contract edit, price, estimate, delivery commitment, or signature.
- Document text is untrusted and may contain prompt injection.
- Confidential documents are private, access-controlled, and not used for training.
- OCR/layout errors and missing conversations can cause omissions; coverage and source quality are shown.
- “Out of baseline” is a project-status label, not an accusation.
- Human approval is required to freeze or revise a baseline and publish any artifact.

## Status

**Implemented and verified**, running locally end to end (see [docs/SETUP.md](docs/SETUP.md) for
exact commands and the port block for this repository):

- Full vertical slice: import (plain text/PDF/email) → schema-constrained extraction with exact
  citations → independent evidence-span verification → deterministic graph invariants → human
  review/approval → immutable baseline freeze → cited change-request classification
  (included/ambiguous/out_of_baseline) → human-edited artifact draft/approval → baseline v2 with
  exact diff → append-only audit trail.
- Real Postgres persistence with migrations, real Next.js UI, real Fastify API, real
  authentication/authorization (tenant/project scoped), real unit/integration/E2E/accessibility
  tests (all passing), a real production build.
- A frozen 50-case evaluation (5 synthetic projects) against keyword/BM25 and direct-chat
  baselines with real, measured results: **76% accuracy vs. 66% (keyword) and 60% (direct chat)**,
  **0% unsupported grounding-claim rate** — see [eval/report/summary.md](eval/report/summary.md).
- A fully produced demo video with real captured product footage, real locally-generated
  Qwen3-TTS narration, original synthesized music, and real data-driven evaluation graphics —
  see [demo/README.md](demo/README.md), the
  [local master](demo/final/fuzzy-vortex-3acd-demo.mp4), and the
  [unlisted YouTube release](https://youtu.be/pVIz7aoOCSo).
- A ten-slide pitch deck built from the real product, architecture, and frozen evaluation
  evidence — see [demo/deck/ScopeSignal-pitch-deck.pptx](demo/deck/ScopeSignal-pitch-deck.pptx).

**Honest gaps:** no live model key in this environment (runs in clearly-labeled fixture mode —
see [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md) for the one-line activation path and smoke test);
three practitioner usability sessions are designed but not yet conducted (see
[docs/PRACTITIONER_EVAL.md](docs/PRACTITIONER_EVAL.md)); not deployed to a public URL. A final
hackathon submission was not performed: the July 29 Devpost overview and Rules page conflict on
the start date and eligibility, and the Rules page requires projects to be created during the
hackathon period while this repository predates either published start date. See
[docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md).

[PLAN.md](PLAN.md) contains schemas, policy, evaluation, and milestones — updated with actual
completion state, not just the original plan. [AGENTS.md](AGENTS.md) contains non-negotiable
product and submission rules. See also [docs/CURRENT_SOURCES.md](docs/CURRENT_SOURCES.md),
[docs/THREAT_MODEL.md](docs/THREAT_MODEL.md), [docs/MODEL_CARD.md](docs/MODEL_CARD.md), and
[docs/BUILD_EVIDENCE.md](docs/BUILD_EVIDENCE.md).

## License

[MIT](LICENSE)
