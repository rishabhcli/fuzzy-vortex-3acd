# Practitioner usability evaluation

## Status: protocol and instrumentation ready; sessions **not yet conducted**

PLAN.md §13 and AGENTS.md's definition of done both call for three consented usability sessions
with agency/project-management practitioners. This is the one release-gate item that genuinely
cannot be produced by an AI agent working alone: it requires real human participants, real
consent, and real scheduling. Rather than skip it or fabricate transcripts, this repository ships
the complete protocol and task script below, ready to run, with an honest "not yet conducted"
status — the same pattern used for the credential-less Anthropic integration
(`docs/INTEGRATIONS.md`): build the real adapter, document the exact activation/run steps, and
never represent a placeholder as the real thing.

**No practitioner quotes, satisfaction scores, time-on-task numbers, or "users said..." claims
appear anywhere in this repository, its demo video, or its deck**, because none of that data
exists yet. Any future session's findings should be appended to this file with the date, and
`eval/report/summary.md` / the deck should only ever cite what is recorded here.

## Protocol

**Participants:** 3 practitioners with agency or client-services project-management experience,
at least one currently active in the role if available. Recruit outside this repository; no
participant identity, contact information, or session recording belongs in the public repo.

**Consent:** obtain informed consent covering: recording (if any), use of anonymized
observations in a hackathon submission, and the right to withdraw at any time. Only the human
entrant may approve use of any resulting quote or finding, per AGENTS.md's human-approval
boundary.

**Materials:** the synthetic `fixtures/projects/marketing-site` (or another fixture project)
pre-loaded with its SOW imported but _not yet reviewed_, so the participant does the review step
live.

**Tasks** (think-aloud, ~20–30 minutes):

1. Review the extracted requirements graph for the pre-loaded SOW; approve/reject each proposed
   node and edge; freeze baseline v1.
2. Submit the SSO-style change request (or an equivalent for whichever fixture project was used)
   and read the resulting classification and cited evidence.
3. Decide whether the classification and citation are trustworthy enough to act on, and explain
   why or why not.
4. Edit the drafted artifact, then approve or reject it.
5. Locate the audit trail entry for their own action just now.

**Data to record per session:** total time, per-task time, every correction or hesitation, direct
quotes about trust/evidence comprehension, any objection to the classification, and whether the
participant changed anything before approving.

**Explicit non-goal:** do not claim or imply revenue, margin, or cost savings from this formative,
3-person sample. Report only what was actually observed (comprehension, trust, friction points).

## Findings

_None yet — sessions have not been conducted as of this build (2026-07-21). Append dated findings
here, in the same session, before citing them anywhere else in the repository._
