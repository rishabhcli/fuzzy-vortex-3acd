# Synthetic fixture corpora

All documents under `fixtures/projects/` are synthetic — invented for this repository, not
copied from any real client engagement. They exist so the pipeline (ingestion → extraction →
evidence → graph → baseline → classification) can run end to end without any confidential
material and without a live model key.

## Fixture-mode extraction marker convention

`@scopesignal/models`'s `FixtureModelProvider` (used whenever `ANTHROPIC_API_KEY` is unset) is a
deterministic, marker-based parser, not general-purpose NLP. Every synthetic SOW in this
directory is written so each fact appears on its own line with one of these prefixes:

| Prefix                        | Node kind                                                                               |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `Deliverable:`                | `deliverable`                                                                           |
| `Acceptance criteria:`        | `acceptance_test` (attaches to the nearest preceding deliverable in the same paragraph) |
| `Owner:`                      | `owner` (attaches to the nearest preceding deliverable)                                 |
| `Depends on:`                 | `dependency` (attaches to the nearest preceding deliverable)                            |
| `Excludes:` / `Out of scope:` | `exclusion`                                                                             |
| `Assumption:`                 | `assumption`                                                                            |
| `Definition:`                 | `definition` (format: `Definition: "term" means ...`)                                   |
| `Deadline:` / `Date:`         | `date` (format: `Deadline: <subject> = <value>`)                                        |
| `Constraint:`                 | `constraint` (format: `Constraint: <subject> = <value>`)                                |

Setting `ANTHROPIC_API_KEY` activates `AnthropicModelProvider`, which targets the identical
`ExtractionProposal` contract using a real schema-constrained model call instead of these markers
— the fixtures still ingest correctly either way, since the marker text is also perfectly valid
plain-English SOW prose.

## Projects

Five projects, matching PLAN.md §12's evaluation corpus:

- `marketing-site/` — agency marketing website + CMS + contact form
- `data-integration/` — nightly CRM → warehouse sync
- `internal-ops-tool/` — internal shipment-tracking tool
- `mobile-app/` — native mobile app with activity feed
- `analytics-rollout/` — self-service analytics dashboard

Each has `sow.txt` (the frozen-baseline source) and, where used by a gold case, a `followups/`
folder with the later email/message that a change-request case is drawn from.
