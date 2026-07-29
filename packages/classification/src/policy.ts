import { CONTRACT_SCHEMA_VERSION } from "@scopesignal/contracts";
import type {
  ClassificationLabel,
  ClassificationReasonCode,
  ClassificationResult,
  MaterialDimension,
} from "@scopesignal/contracts";
import type {
  ClassificationProposal,
  DimensionAssessment,
  GraphNodeSummary,
} from "@scopesignal/models";
import { RULESET_VERSION } from "./version.js";

type DimensionOutcome = "included" | "excluded_conflict" | "new" | "ambiguous";

interface EvaluatedDimension {
  outcome: DimensionOutcome;
  dimension: MaterialDimension;
  reasonCode: ClassificationReasonCode;
  affectedNodeIds: string[];
  citedEvidenceIds: string[];
  missingFact: string | null;
}

const CONFIDENCE_THRESHOLD = 0.5;

const NEW_DIMENSION_REASON: Record<MaterialDimension, ClassificationReasonCode> = {
  capability: "new_capability_not_in_baseline",
  actor_or_user_group: "new_actor_group",
  integration: "new_integration",
  nonfunctional_threshold: "new_nonfunctional_threshold",
  deadline: "new_deadline",
  acceptance_obligation: "new_capability_not_in_baseline",
};

function findNodeByLabel(nodes: GraphNodeSummary[], label: string): GraphNodeSummary | undefined {
  return nodes.find((n) => n.label === label);
}

/** Only trusts a quote as evidence if it matches a quote already attached to one of the given nodes. */
function resolveEvidenceIds(candidateNodes: GraphNodeSummary[], quotes: string[]): string[] {
  const ids = new Set<string>();
  for (const quote of quotes) {
    for (const node of candidateNodes) {
      const idx = node.evidenceQuotes.indexOf(quote);
      if (idx !== -1 && node.evidenceIds[idx]) {
        ids.add(node.evidenceIds[idx] as string);
      }
    }
  }
  return Array.from(ids);
}

function evaluateDimension(
  assessment: DimensionAssessment,
  approvedNodes: GraphNodeSummary[],
): EvaluatedDimension {
  if (assessment.isUndefinedTerm) {
    return {
      outcome: "ambiguous",
      dimension: assessment.dimension,
      reasonCode: "undefined_term",
      affectedNodeIds: [],
      citedEvidenceIds: [],
      missingFact: `Definition of "${assessment.requestedValue}"`,
    };
  }

  if (assessment.conflictsWithExclusionLabel) {
    const exclusion = findNodeByLabel(approvedNodes, assessment.conflictsWithExclusionLabel);
    const resolvedIds = exclusion ? resolveEvidenceIds([exclusion], assessment.citedQuotes) : [];
    if (exclusion && exclusion.status === "approved" && resolvedIds.length > 0) {
      return {
        outcome: "excluded_conflict",
        dimension: assessment.dimension,
        reasonCode: "conflicts_with_exclusion",
        affectedNodeIds: [exclusion.id],
        citedEvidenceIds: resolvedIds,
        missingFact: null,
      };
    }
    return {
      outcome: "ambiguous",
      dimension: assessment.dimension,
      reasonCode: "conflicting_evidence",
      affectedNodeIds: exclusion ? [exclusion.id] : [],
      citedEvidenceIds: [],
      missingFact: `Confirmation that "${assessment.requestedValue}" conflicts with an approved exclusion`,
    };
  }

  if (assessment.matchesApprovedNode) {
    const matchedNodes = assessment.matchedNodeLabels
      .map((label) => findNodeByLabel(approvedNodes, label))
      .filter((n): n is GraphNodeSummary => n !== undefined && n.status === "approved");
    const resolvedIds = resolveEvidenceIds(matchedNodes, assessment.citedQuotes);

    if (
      matchedNodes.length > 0 &&
      resolvedIds.length > 0 &&
      assessment.confidence >= CONFIDENCE_THRESHOLD
    ) {
      return {
        outcome: "included",
        dimension: assessment.dimension,
        reasonCode: "entailed_by_approved_node",
        affectedNodeIds: matchedNodes.map((n) => n.id),
        citedEvidenceIds: resolvedIds,
        missingFact: null,
      };
    }
    return {
      outcome: "ambiguous",
      dimension: assessment.dimension,
      reasonCode: "missing_evidence",
      affectedNodeIds: matchedNodes.map((n) => n.id),
      citedEvidenceIds: [],
      missingFact: `Evidence linking "${assessment.requestedValue}" to an approved deliverable`,
    };
  }

  if (assessment.citedQuotes.length === 0) {
    return {
      outcome: "ambiguous",
      dimension: assessment.dimension,
      reasonCode: "missing_evidence",
      affectedNodeIds: [],
      citedEvidenceIds: [],
      missingFact: `Evidence that "${assessment.requestedValue}" is new`,
    };
  }

  return {
    outcome: "new",
    dimension: assessment.dimension,
    reasonCode: NEW_DIMENSION_REASON[assessment.dimension],
    affectedNodeIds: [],
    citedEvidenceIds: [],
    missingFact: null,
  };
}

export interface ApplyPolicyInput {
  id: string;
  changeRequestId: string;
  baselineId: string;
  proposal: ClassificationProposal;
  approvedNodes: GraphNodeSummary[];
  createdAt: string;
}

/**
 * Deterministic final policy over the model's per-dimension proposal (see
 * PLAN.md #9). Precedence, most to least confident: an evidenced exclusion
 * conflict makes the whole request out_of_baseline; otherwise any ambiguous
 * dimension makes the whole request abstain; otherwise any dimension that
 * is demonstrably new (with evidence) makes it out_of_baseline; only when
 * every dimension is included does the request classify as included.
 */
export function applyChangePolicy(input: ApplyPolicyInput): ClassificationResult {
  const evaluated = input.proposal.dimensionAssessments.map((a) =>
    evaluateDimension(a, input.approvedNodes),
  );

  let label: ClassificationLabel;
  if (evaluated.some((e) => e.outcome === "excluded_conflict")) {
    label = "out_of_baseline";
  } else if (evaluated.some((e) => e.outcome === "ambiguous")) {
    label = "ambiguous";
  } else if (evaluated.some((e) => e.outcome === "new")) {
    label = "out_of_baseline";
  } else {
    label = "included";
  }

  const affectedNodeIds = Array.from(new Set(evaluated.flatMap((e) => e.affectedNodeIds)));
  const citedEvidenceIds = Array.from(new Set(evaluated.flatMap((e) => e.citedEvidenceIds)));
  const reasonCodes = Array.from(new Set(evaluated.map((e) => e.reasonCode)));
  const missingFacts = Array.from(
    new Set([
      ...evaluated.map((e) => e.missingFact).filter((f): f is string => Boolean(f)),
      ...input.proposal.candidateMissingFacts,
    ]),
  );
  const materialDimensions = Array.from(new Set(evaluated.map((e) => e.dimension)));

  return {
    id: input.id,
    changeRequestId: input.changeRequestId,
    baselineId: input.baselineId,
    label,
    materialDimensions,
    affectedNodeIds,
    citedEvidenceIds,
    reasonCodes,
    missingFacts,
    topClarification:
      label === "included" ? null : (input.proposal.candidateClarificationQuestions[0] ?? null),
    modelVersion: input.proposal.modelVersion,
    promptVersion: input.proposal.promptVersion,
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    rulesetVersion: RULESET_VERSION,
    isFixtureMode: input.proposal.isFixtureMode,
    createdAt: input.createdAt,
  };
}
