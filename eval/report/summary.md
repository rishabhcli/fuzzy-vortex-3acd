# ScopeSignal evaluation report

Generated: 2026-07-21T18:52:46.481Z
Provider mode: FIXTURE (deterministic local heuristic, no live model key set)
Model version: fixture-deterministic-1.0.0
Cases: 50 (5 synthetic projects x 10 gold change requests, per PLAN.md §12)

## ScopeSignal (graph + evidence + deterministic policy)

| Class | Support | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| included | 20 | 1.00 | 0.45 | 0.62 |
| ambiguous | 10 | 0.82 | 0.90 | 0.86 |
| out_of_baseline | 20 | 0.67 | 1.00 | 0.80 |

Accuracy: **76.0%** · Macro F1: **0.76**

- Unsupported grounding-claim rate ("included" or "conflicts with exclusion" verdicts with no cited evidence - excludes "new capability" verdicts, which correctly cite nothing since they assert an absence): **0.0%**
- Abstention rate (classified ambiguous): **22.0%**
- Affected-node recall (on cases with a known related requirement): **100.0%**
- Average latency: 0.15ms (fixture mode is a local deterministic computation; live-mode latency depends on the Anthropic API and has not been measured - see docs/CURRENT_SOURCES.md)

## Baseline 1: keyword/BM25 closest-clause match

| Class | Support | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| included | 20 | 0.56 | 1.00 | 0.71 |
| ambiguous | 10 | 1.00 | 0.10 | 0.18 |
| out_of_baseline | 20 | 0.92 | 0.60 | 0.73 |

Accuracy: **66.0%** · Macro F1: **0.54**

No evidence verification, no baseline-immutability model, and no true abstention state beyond a low-confidence score band.

## Baseline 2: direct chat over the raw documents

| Class | Support | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| included | 20 | 0.67 | 1.00 | 0.80 |
| ambiguous | 10 | 0.42 | 0.50 | 0.45 |
| out_of_baseline | 20 | 0.63 | 0.25 | 0.36 |

Accuracy: **60.0%** · Macro F1: **0.54**

No graph, no per-dimension reasoning, no distinction between "matches a deliverable" and "conflicts with an exclusion" - the generic document-chat failure mode this project is built to outperform.

## Honest limitations of this run

- All three systems ran in **fixture mode**: extraction and classification use a deterministic, marker-based/keyword-overlap heuristic, not a live LLM. This is clearly weaker at genuine semantic understanding than the live Anthropic adapter would be, particularly for the "acceptance-test-level" paraphrase cases (see case `*-10` in each gold file) and for exclusion clauses that share vocabulary with their own deliverable (see `data-integration-04`). Re-running with `ANTHROPIC_API_KEY` set is expected to change these numbers and is the next validation step once credentials are available.
- This is a single frozen run authored alongside the gold set in the same session; per AGENTS.md, gold labels and the classifier were not modified after inspecting these results.
- The gold set is single-author synthetic data (not independently double-reviewed by a second human), so treat class balance and edge-case coverage as a first frozen draft, not a validated research benchmark.
