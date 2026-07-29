# Hackathon submission checklist

Event: AI Builders Hackathon 2026, window **August 1–25, 2026** (not yet open as of this build,
2026-07-21) — https://ai-builders-hackathon-2026.devpost.com/. Re-verify this page before actually
submitting; rules may change before the window opens.

**Eligibility note:** the live page restricts entry to students (companies/professional
organizations excluded). This repository does not assert the entrant's eligibility — only the
human entrant can confirm that, per AGENTS.md's human-approval boundary — but it's flagged here so
it isn't missed.

| Item                                                                               | Status                                                                                                          | Where                                                                  |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Public GitHub repository, licensed, with setup instructions                        | MIT `LICENSE` added; repo not yet pushed to the public remote as of this build — see "Repository state" below | This repo; `LICENSE`; `docs/SETUP.md`                                  |
| Working deployed/resettable synthetic app                                          | Runs locally end to end; **not deployed to a public URL** (no deployment target was authorized in this session) | `docs/SETUP.md`                                                        |
| Demo video ≤ 5 minutes                                                             | Done — real product footage + real Qwen3-TTS narration + original music, 2:41 total, well under the 5:00 limit  | `demo/final/fuzzy-vortex-3acd-demo.mp4`, `demo/final/METADATA.md`      |
| Deck ≤ 10 slides                                                                   | Done — 10 slides, built from real screenshots, the real architecture diagram, and real frozen eval numbers (no fabricated data or user feedback) | `demo/deck/ScopeSignal-pitch-deck.pptx`                                |
| Screenshots: citation, graph, baseline, classification, artifact, evaluation/audit | Done — 7 real frame-grabs + 1 generated architecture diagram                                                    | `demo/screenshots/`                                                    |
| 50-case dataset, rubric, results, baseline implementations                         | Done — real, run, frozen                                                                                        | `eval/gold/`, `eval/report/`, `packages/classification/src/baselines/` |
| Model/system card, architecture, threat/privacy model                              | Done                                                                                                            | `docs/MODEL_CARD.md`, `docs/SETUP.md`, `docs/THREAT_MODEL.md`          |
| Practitioner protocol/findings/change trace with consent                           | Protocol ready; **sessions not conducted**                                                                      | `docs/PRACTITIONER_EVAL.md`                                            |
| Setup/env/sample project, attribution, limitations, build-period disclosure        | Done                                                                                                            | `docs/SETUP.md`, `docs/CURRENT_SOURCES.md`, this file                  |
| Entrant/team facts                                                                 | **Not recorded — human-verified only, out of scope for this agent**                                             | —                                                                      |
| Actual submission via Devpost                                                      | **Not performed** — event window has not opened; submission is an irreversible, entrant-only action             | —                                                                      |

## Repository state

As of this build, the working tree contains the full product but the initial commit(s) had not
yet been made or pushed to `origin` (`https://github.com/rishabhcli/fuzzy-vortex-3acd`) — creating
and pushing that history is a decision left to the human entrant to confirm, not something this
agent does unprompted for a change of this size. Once pushed, this row is genuinely "done."

## What this agent will not do

Per this project's own AGENTS.md human-approval boundary and this session's operating
constraints: this agent does not submit the project, does not assert team/entrant eligibility
facts, does not deploy to a public URL, and does not fabricate the practitioner sessions or a
deck it did not build. Each of those is called out above as its real, current status rather than
marked "done."
