import type { ClassificationProposal, DimensionAssessment, GraphNodeSummary } from "../types.js";
import { FIXTURE_MODEL_VERSION, MODEL_PROMPT_VERSION } from "../types.js";
import { overlapRatio, tokenize, VAGUE_TERM_PATTERN } from "./text-similarity.js";

const DELIVERABLE_MATCH_THRESHOLD = 0.34;
/**
 * Exclusion clauses are short, specific phrases - a couple of overlapping
 * tokens (especially a rare acronym like "SSO") is a meaningful signal even
 * though it's a smaller fraction of the clause than the deliverable
 * threshold requires. Kept lower deliberately: a missed exclusion conflict
 * is a worse failure mode here than an occasional false "possible conflict".
 */
const EXCLUSION_MATCH_THRESHOLD = 0.2;

/**
 * Fixture-mode classification proposal: keyword-overlap heuristics over the
 * approved baseline. Deliberately simple and fully deterministic - the
 * deterministic policy engine in @scopesignal/classification (not this
 * function) is what actually decides included/ambiguous/out_of_baseline.
 */
export function classifyFixture(
  requestText: string,
  approvedNodes: GraphNodeSummary[],
): ClassificationProposal {
  const requestTokens = tokenize(requestText);
  const assessments: DimensionAssessment[] = [];
  let matchedSomething = false;

  const exclusions = approvedNodes.filter((n) => n.kind === "exclusion");
  const deliverables = approvedNodes.filter((n) => n.kind === "deliverable");
  const definitions = approvedNodes.filter((n) => n.kind === "definition");

  for (const exclusion of exclusions) {
    const ratio = overlapRatio(requestTokens, tokenize(exclusion.label));
    if (ratio >= EXCLUSION_MATCH_THRESHOLD) {
      matchedSomething = true;
      assessments.push({
        dimension: "integration",
        requestedValue: requestText.slice(0, 160),
        matchesApprovedNode: false,
        matchedNodeLabels: [],
        conflictsWithExclusionLabel: exclusion.label,
        citedQuotes: exclusion.evidenceQuotes,
        confidence: Math.min(1, ratio),
        isUndefinedTerm: false,
        reasoning: `Request overlaps with approved exclusion "${exclusion.label}".`,
      });
    }
  }

  for (const deliverable of deliverables) {
    const ratio = overlapRatio(
      requestTokens,
      tokenize(`${deliverable.label} ${JSON.stringify(deliverable.value ?? "")}`),
    );
    if (ratio >= DELIVERABLE_MATCH_THRESHOLD) {
      matchedSomething = true;
      assessments.push({
        dimension: "capability",
        requestedValue: requestText.slice(0, 160),
        matchesApprovedNode: true,
        matchedNodeLabels: [deliverable.label],
        conflictsWithExclusionLabel: null,
        citedQuotes: deliverable.evidenceQuotes,
        confidence: Math.min(1, ratio),
        isUndefinedTerm: false,
        reasoning: `Request appears entailed by approved deliverable "${deliverable.label}".`,
      });
    }
  }

  const vague = VAGUE_TERM_PATTERN.exec(requestText);
  if (vague) {
    const term = vague[0].toLowerCase();
    const hasDefinition = definitions.some((d) => d.label.toLowerCase().includes(term));
    if (!hasDefinition) {
      assessments.push({
        dimension: "acceptance_obligation",
        requestedValue: vague[0],
        matchesApprovedNode: false,
        matchedNodeLabels: [],
        conflictsWithExclusionLabel: null,
        citedQuotes: [],
        confidence: 0.3,
        isUndefinedTerm: true,
        reasoning: `Request uses undefined term "${vague[0]}" with no linked definition in the baseline.`,
      });
    }
  }

  if (!matchedSomething) {
    assessments.push({
      dimension: "capability",
      requestedValue: requestText.slice(0, 160),
      matchesApprovedNode: false,
      matchedNodeLabels: [],
      conflictsWithExclusionLabel: null,
      citedQuotes: [requestText.slice(0, 160)],
      confidence: 0.7,
      isUndefinedTerm: false,
      reasoning:
        "Request does not overlap with any approved deliverable, owner, dependency, or exclusion in the frozen baseline.",
    });
  }

  const clarifications = assessments
    .filter((a) => a.isUndefinedTerm || (!a.matchesApprovedNode && !a.conflictsWithExclusionLabel))
    .map((a) => `What specifically does "${a.requestedValue}" require, and who will own it?`);

  return {
    dimensionAssessments: assessments,
    candidateClarificationQuestions: clarifications.slice(0, 3),
    candidateMissingFacts: assessments
      .filter((a) => a.isUndefinedTerm)
      .map((a) => `Definition of "${a.requestedValue}"`),
    modelVersion: FIXTURE_MODEL_VERSION,
    promptVersion: MODEL_PROMPT_VERSION,
    isFixtureMode: true,
  };
}
