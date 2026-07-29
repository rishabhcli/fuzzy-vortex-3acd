# Hackathon submission checklist

Event: AI Builders Hackathon 2026. Re-checked live on **2026-07-29**:
the overview says submissions open soon and shows **August 10–25**, while
the Rules page says the hackathon begins **August 21**, ends August 25, and
requires all submissions to be created during that period. See
`docs/CURRENT_SOURCES.md`.

**Eligibility note:** the overview restricts entry to students and excludes
companies/professional organizations, while the Rules page lists a broader
set of eligible builders. The project does not resolve that contradiction
or assert entrant eligibility.

| Item                                                                               | Status                                                                                                                                           | Where                                                                            |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Public GitHub repository, licensed, with setup instructions                        | Done — public, MIT licensed, `main` default branch, release history pushed                                                                       | https://github.com/rishabhcli/fuzzy-vortex-3acd; `LICENSE`; `docs/SETUP.md`      |
| Working deployed/resettable synthetic app                                          | Runs locally end to end; **not deployed to a public URL** (no deployment target was authorized in this session)                                  | `docs/SETUP.md`                                                                  |
| Demo video ≤ 5 minutes                                                             | Done — 2:41 unlisted release, custom thumbnail, authored captions, HD complete, checks clear                                                     | https://youtu.be/pVIz7aoOCSo; `demo/final/`; `demo/captions/`; `demo/thumbnail/` |
| Deck ≤ 10 slides                                                                   | Done — 10 slides, built from real screenshots, the real architecture diagram, and real frozen eval numbers (no fabricated data or user feedback) | `demo/deck/ScopeSignal-pitch-deck.pptx`                                          |
| Screenshots: citation, graph, baseline, classification, artifact, evaluation/audit | Done — 7 real frame-grabs + 1 generated architecture diagram                                                                                     | `demo/screenshots/`                                                              |
| 50-case dataset, rubric, results, baseline implementations                         | Done — real, run, frozen                                                                                                                         | `eval/gold/`, `eval/report/`, `packages/classification/src/baselines/`           |
| Model/system card, architecture, threat/privacy model                              | Done                                                                                                                                             | `docs/MODEL_CARD.md`, `docs/SETUP.md`, `docs/THREAT_MODEL.md`                    |
| Practitioner protocol/findings/change trace with consent                           | Protocol ready; **sessions not conducted**                                                                                                       | `docs/PRACTITIONER_EVAL.md`                                                      |
| Setup/env/sample project, attribution, limitations, build-period disclosure        | Done                                                                                                                                             | `docs/SETUP.md`, `docs/CURRENT_SOURCES.md`, this file                            |
| Entrant/team facts                                                                 | Not recorded; no eligibility claim is inferred from conflicting event pages                                                                      | —                                                                                |
| Actual submission via Devpost                                                      | **Not performed** — repository predates both published start dates and the Rules require creation during the hackathon period                    | Live Rules page; `docs/CURRENT_SOURCES.md`                                       |

## Repository state

The full product, evaluation, deck, screenshots, media master, captions, and
thumbnail are committed on `main`. The repository is public at
<https://github.com/rishabhcli/fuzzy-vortex-3acd>, and the release is pushed
to `origin/main`.

## What this agent will not do

The event submission is not made because it would contradict the live
build-period rule, not because the media or repository package is missing.
The project also does not invent entrant eligibility, practitioner sessions,
live-model evidence, a deployment, or user traction. Those boundaries remain
visible in the README, video, deck, and evaluation report.
