# Build evidence: skills used and what they changed

Honest account of which packaged skills were materially invoked during this build session, and
what each one actually changed. Skills not listed below were not invoked as formal tool calls;
where their spirit was still followed through ordinary engineering discipline, that is noted
separately rather than claimed as skill usage.

## Materially invoked

### `frontend-design`

Invoked before writing any `apps/web` UI code, with the brief: an evidence/trust-workflow B2B
product, needing a serious visual system that avoids the generic AI-template defaults (warm
cream + serif + terracotta; near-black + neon accent; broadsheet hairlines).

What it changed, concretely:

- Established a two-typeface system with semantic meaning rather than decoration: **Newsreader**
  (serif) for raw source-document/citation text, **IBM Plex Sans** for system-generated UI/labels,
  **IBM Plex Mono** for IDs/hashes/refs — the type pairing itself encodes "this is quoted from the
  document" vs. "this is the system's judgment," which is the product's core trust claim.
- Set a cool archival-paper palette (`--color-paper: #f1f2ec`, `--color-ink: #1b2430`) instead of
  the cliché warm-cream default, with a single teal (`--color-evidence`) reserved exclusively for
  citation/evidence styling, and separate muted moss-green/brick-red for approved/blocker states.
- Defined the signature interaction: evidence citations render inline as underlined serif spans
  directly beneath the system's claim (see `apps/web/src/app/globals.css` `.evidence-span`,
  used on the graph review and change-request screens) rather than a generic tooltip or modal.
- Every color pairing was checked against real content in the browser, not just planned — this
  caught a real WCAG AA contrast failure (`--color-muted` at 4.48:1 against the paper background,
  below the 4.5:1 threshold), fixed by darkening it to `#565a61` (6.15:1), verified with
  `@axe-core/playwright` before and after.

Files changed: `apps/web/src/app/globals.css`, `apps/web/src/app/layout.tsx`, and the resulting
structure of every page component under `apps/web/src/app/**`.

## Followed in spirit, not invoked as a named skill

- **Systematic debugging.** Two real defects were found through live testing rather than
  inspection alone, and both were root-caused before being patched:
  1. Edge misattribution when two extracted nodes share identical label text (e.g. a deliverable
     name repeated in a "Depends on:" line) — traced to a label-keyed `Map` in the extraction
     pipeline silently overwriting entries; fixed by switching node/edge references from label
     text to a per-extraction unique `ref`, across `@scopesignal/models`, the Anthropic prompt/
     schema, and `services/api/src/services/ingestion-service.ts`. Regression tests added in
     `packages/models/src/fixture/extract.test.ts`.
  2. Baseline freeze silently succeeding with zero approved nodes when proposals were never
     reviewed — traced to the freeze precondition only checking validation _findings_, not
     whether any node/edge was still `proposed`. Fixed with an explicit
     `UnreviewedProposalsError` guard in `services/api/src/services/baseline-service.ts`, covered
     by `services/api/src/golden-path.integration.test.ts`.
- **Verification before completion.** Every completion claim in this build (unit/integration
  tests, the E2E judge journey, accessibility checks, the production build, the 50-case
  evaluation) was actually run in this session, with raw output inspected, not assumed from
  reading the code. Evidence: `eval/report/results.json` / `summary.md` are real generated
  output, not authored numbers; `docs/CURRENT_SOURCES.md` is compiled from installed-package
  READMEs and a live fetch of the hackathon page, not from memory.

## Not applicable this session

- macOS/SwiftUI/XcodeBuildMCP skills: no native macOS work in this product.
- `insforge` / Stripe / other integrated-product skills: not part of this stack.
