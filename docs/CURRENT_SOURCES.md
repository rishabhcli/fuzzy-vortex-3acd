# Current-documentation sources and version decisions

Every version-sensitive implementation decision below was checked against a primary source
(official docs, official registry, or the live event page) on the access date shown, not from
memory. Runtime/package entries were checked **2026-07-21**. Hackathon
rules were re-checked in an authenticated browser on **2026-07-29**.

## Hackathon rules (live, re-checked)

| Item                 | Finding                                                                                                                               | Source                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Overview schedule    | “Submissions open soon”; August 10–25, 2026                                                                                           | https://ai-builders-hackathon-2026.devpost.com/      |
| Rules schedule       | Registration opens June 16; hackathon begins August 21; submission deadline August 25; participants have five days                    | https://ai-builders-hackathon-2026.devpost.com/rules |
| Overview eligibility | Above local age of majority; students only; companies/professional organizations excluded; listed country/territory exceptions        | https://ai-builders-hackathon-2026.devpost.com/      |
| Rules eligibility    | Worldwide; students/recent graduates, developers, AI/ML practitioners, designers, founders, open-source contributors, and enthusiasts | https://ai-builders-hackathon-2026.devpost.com/rules |
| Build-period rule    | “All submissions must be created during the hackathon period”                                                                         | https://ai-builders-hackathon-2026.devpost.com/rules |
| Demo video limit     | Up to 5 minutes; Rules recommends 3–5 minutes                                                                                         | Both live pages                                      |
| Deck limit           | Up to 10 slides                                                                                                                       | https://ai-builders-hackathon-2026.devpost.com/      |
| Judging weights      | Innovation 20% · Technical Implementation 25% · Problem/Impact 25% · UX 15% · Demo 15%                                                | https://ai-builders-hackathon-2026.devpost.com/      |

**Decision and disclosure:** the overview and Rules page conflict on both
start date and eligibility. The build-period rule is unambiguous on the live
Rules page, however, and this repository's implementation commit predates
both August start dates. ScopeSignal is therefore not submitted to this
event unless the organizer changes or clarifies that requirement. No
entrant eligibility representation is inferred.

## Runtime and framework versions (installed, pinned in lockfile)

| Package                                                                                   | Version installed               | Why this version                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                                                                                   | v26.x                           | Already provisioned in this environment; satisfies Next.js 16 / pdf-parse's Node 20–24 support window (see below) — verified compatible at install time.                                                                                                                                                                                                         |
| Next.js                                                                                   | 16.2.10                         | Latest stable resolved by `npm view` at install time; App Router used throughout.                                                                                                                                                                                                                                                                                |
| React / React DOM                                                                         | 19.2.7                          | Matches Next.js 16's peer requirement.                                                                                                                                                                                                                                                                                                                           |
| TypeScript                                                                                | 5.7.3                           | Current stable at install time, strict mode enabled repo-wide.                                                                                                                                                                                                                                                                                                   |
| Zod                                                                                       | 4.4.3                           | Current major (v4) at install time; used for every contract schema.                                                                                                                                                                                                                                                                                              |
| drizzle-orm / drizzle-kit                                                                 | 0.45.2                          | Current stable at install time; Postgres dialect via `postgres.js`.                                                                                                                                                                                                                                                                                              |
| pdf-parse                                                                                 | 2.4.5                           | Current major (v2, class-based `PDFParse` API) — verified the v1→v2 API migration directly from the installed package's README rather than assuming the old `pdf(buffer)` function-call API still works. Supports Node 20/22/23/24; not supported on 18/19/21.                                                                                                   |
| Fastify                                                                                   | current 5.x resolved at install | API server framework.                                                                                                                                                                                                                                                                                                                                            |
| @playwright/test                                                                          | 1.61.1                          | E2E + accessibility runner.                                                                                                                                                                                                                                                                                                                                      |
| @axe-core/playwright                                                                      | 4.12.1                          | WCAG 2 A/AA automated checks.                                                                                                                                                                                                                                                                                                                                    |
| @anthropic-ai/sdk                                                                         | 0.112.4                         | Real-provider adapter dependency (see below — not exercised live in this session, no API key present).                                                                                                                                                                                                                                                           |
| Remotion (`remotion`, `@remotion/cli`, `@remotion/media-utils`, `@remotion/google-fonts`) | 4.0.496                         | Latest stable resolved by `npm view` at demo-pipeline build time (one patch above the 4.0.495 initially checked); pinned exactly in `demo/animation/package.json`. Demo composition source in `demo/animation/src/`, rendered via `remotion render` — see `demo/README.md` for the full command chain and `demo/final/METADATA.md` for the measured output spec. |

## Model provider

- **Live mode target:** Anthropic Messages API via `@anthropic-ai/sdk`. Model id used when a key
  is configured: `claude-sonnet-5` (current Claude 5-family model per this environment's system
  configuration), overridable via `ANTHROPIC_MODEL`.
- **This session:** `ANTHROPIC_API_KEY` was not present in the environment (`env` inspected for
  the variable name only, value never printed). ScopeSignal therefore ran, end to end, in
  **FIXTURE mode** — a deterministic local extraction/classification adapter satisfying the exact
  same `ExtractionProposal` / `ClassificationProposal` contracts the live adapter must satisfy.
  This is visibly labeled in the product UI (a "fixture mode" pill on every classification) and in
  every evaluation/demo artifact. Activating the real provider is a one-line environment change
  (`ANTHROPIC_API_KEY=...` in `.env`) — see `docs/INTEGRATIONS.md`.

## PDF ingestion API (verified from installed package, not memory)

`pdf-parse@2.4.5` ships a `PDFParse` class (`new PDFParse({ data: buffer })`, `await parser.getText()`
returning `{ pages: [{ num, text }], text }`, `await parser.destroy()`), replacing the old
`pdf(buffer) => Promise<{ text }>` function API from v1. `packages/ingestion/src/parse-pdf.ts` was
written directly against this class-based API after reading the installed package's own README
(`node_modules/.pnpm/pdf-parse@2.4.5/.../README.md`), not from a remembered v1 snippet.

## MLX-Audio / Qwen3-TTS (for the demo narration pipeline)

- Library: `Blaizzy/mlx-audio` (https://github.com/Blaizzy/mlx-audio), a TTS/STT/STS library built
  on Apple's MLX framework for Apple Silicon, with first-class Qwen3-TTS support.
- Model: `mlx-community/Qwen3-TTS-12Hz-1.7B-Base-8bit`, as mandated by the build instructions for
  this run. Resolved snapshot revision `e7dd0585652209fa0d7783659aad4e8a324de11c` (from the shared
  Hugging Face cache at generation time).
- `mlx-audio==0.4.5` (`mlx==0.32.0`, `mlx-lm==0.31.3`, `transformers==5.12.1`) — exact pinned set
  in `demo/requirements.txt`, recorded after the real generation run in this session.
- Narration was generated scene-by-scene (8 scenes, 2 takes each) behind an exclusive OS-level
  file lock at `/tmp/hackathon-qwen3-tts.lock` (Python `fcntl.flock`), with each take verified via
  a local Whisper (`large-v3-turbo`) transcript-recall check against the intended script text.
  Measured sample rate is 24 kHz mono (the "12Hz" in the model name is the internal speech-codec
  frame rate, not the output audio sample rate — measured directly with `ffprobe`, not assumed
  from the name). Full per-take data in `demo/audio/narration/PROVENANCE.md`.

## Host environment checked before any media/build work

- Apple Silicon (arm64) confirmed via `uname -m`.
- Docker 29.6.1, ffmpeg 8.1.2 (with videotoolbox/audiotoolbox hardware acceleration), Python
  3.13.14 all present and used as-is; no downloads of alternative encoders were needed.
