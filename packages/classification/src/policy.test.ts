import { describe, expect, it } from "vitest";
import type { GraphNodeSummary } from "@scopesignal/models";
import { applyChangePolicy } from "./policy.js";

const deliverable: GraphNodeSummary = {
  id: "node_deliverable",
  kind: "deliverable",
  label: "Password-based login",
  value: null,
  status: "approved",
  evidenceQuotes: ["Deliverable: Password-based login."],
  evidenceIds: ["ev_deliverable"],
};

const exclusion: GraphNodeSummary = {
  id: "node_exclusion",
  kind: "exclusion",
  label: "third-party identity systems",
  value: null,
  status: "approved",
  evidenceQuotes: ["Excludes: third-party identity systems."],
  evidenceIds: ["ev_exclusion"],
};

const baseInput = {
  id: "result_1",
  changeRequestId: "cr_1",
  baselineId: "baseline_1",
  createdAt: "2026-07-20T00:00:00.000Z",
};

describe("applyChangePolicy", () => {
  it("classifies as included only when every dimension is entailed with valid evidence", () => {
    const result = applyChangePolicy({
      ...baseInput,
      approvedNodes: [deliverable],
      proposal: {
        dimensionAssessments: [
          {
            dimension: "capability",
            requestedValue: "password login",
            matchesApprovedNode: true,
            matchedNodeLabels: ["Password-based login"],
            conflictsWithExclusionLabel: null,
            citedQuotes: ["Deliverable: Password-based login."],
            confidence: 0.9,
            isUndefinedTerm: false,
            reasoning: "matches",
          },
        ],
        candidateClarificationQuestions: [],
        candidateMissingFacts: [],
        modelVersion: "test",
        promptVersion: "test",
        isFixtureMode: true,
      },
    });

    expect(result.label).toBe("included");
    expect(result.reasonCodes).toEqual(["entailed_by_approved_node"]);
    expect(result.citedEvidenceIds).toEqual(["ev_deliverable"]);
    expect(result.topClarification).toBeNull();
  });

  it("classifies as out_of_baseline when a dimension conflicts with an evidenced exclusion", () => {
    const result = applyChangePolicy({
      ...baseInput,
      approvedNodes: [deliverable, exclusion],
      proposal: {
        dimensionAssessments: [
          {
            dimension: "integration",
            requestedValue: "enterprise SSO",
            matchesApprovedNode: false,
            matchedNodeLabels: [],
            conflictsWithExclusionLabel: "third-party identity systems",
            citedQuotes: ["Excludes: third-party identity systems."],
            confidence: 0.95,
            isUndefinedTerm: false,
            reasoning: "conflicts",
          },
        ],
        candidateClarificationQuestions: ["What does enterprise SSO require?"],
        candidateMissingFacts: [],
        modelVersion: "test",
        promptVersion: "test",
        isFixtureMode: true,
      },
    });

    expect(result.label).toBe("out_of_baseline");
    expect(result.reasonCodes).toEqual(["conflicts_with_exclusion"]);
    expect(result.affectedNodeIds).toEqual([exclusion.id]);
    expect(result.topClarification).toBe("What does enterprise SSO require?");
  });

  it("abstains as ambiguous when a dimension relies on an undefined term, even if others are included", () => {
    const result = applyChangePolicy({
      ...baseInput,
      approvedNodes: [deliverable],
      proposal: {
        dimensionAssessments: [
          {
            dimension: "capability",
            requestedValue: "password login",
            matchesApprovedNode: true,
            matchedNodeLabels: ["Password-based login"],
            conflictsWithExclusionLabel: null,
            citedQuotes: ["Deliverable: Password-based login."],
            confidence: 0.9,
            isUndefinedTerm: false,
            reasoning: "matches",
          },
          {
            dimension: "nonfunctional_threshold",
            requestedValue: "reasonable response time",
            matchesApprovedNode: false,
            matchedNodeLabels: [],
            conflictsWithExclusionLabel: null,
            citedQuotes: [],
            confidence: 0.3,
            isUndefinedTerm: true,
            reasoning: "undefined",
          },
        ],
        candidateClarificationQuestions: [],
        candidateMissingFacts: [],
        modelVersion: "test",
        promptVersion: "test",
        isFixtureMode: true,
      },
    });

    expect(result.label).toBe("ambiguous");
    expect(result.reasonCodes).toContain("undefined_term");
  });

  it("classifies as out_of_baseline when a dimension is new and evidenced by the request text", () => {
    const result = applyChangePolicy({
      ...baseInput,
      approvedNodes: [deliverable],
      proposal: {
        dimensionAssessments: [
          {
            dimension: "capability",
            requestedValue: "admin dashboard",
            matchesApprovedNode: false,
            matchedNodeLabels: [],
            conflictsWithExclusionLabel: null,
            citedQuotes: ["We would also like an admin dashboard."],
            confidence: 0.7,
            isUndefinedTerm: false,
            reasoning: "not in baseline",
          },
        ],
        candidateClarificationQuestions: [],
        candidateMissingFacts: [],
        modelVersion: "test",
        promptVersion: "test",
        isFixtureMode: true,
      },
    });

    expect(result.label).toBe("out_of_baseline");
    expect(result.reasonCodes).toEqual(["new_capability_not_in_baseline"]);
  });

  it("downgrades a claimed match to ambiguous when the cited quote does not match any known evidence", () => {
    const result = applyChangePolicy({
      ...baseInput,
      approvedNodes: [deliverable],
      proposal: {
        dimensionAssessments: [
          {
            dimension: "capability",
            requestedValue: "password login",
            matchesApprovedNode: true,
            matchedNodeLabels: ["Password-based login"],
            conflictsWithExclusionLabel: null,
            citedQuotes: ["This quote was never verified against any source"],
            confidence: 0.9,
            isUndefinedTerm: false,
            reasoning: "hallucinated citation",
          },
        ],
        candidateClarificationQuestions: [],
        candidateMissingFacts: [],
        modelVersion: "test",
        promptVersion: "test",
        isFixtureMode: true,
      },
    });

    expect(result.label).toBe("ambiguous");
    expect(result.reasonCodes).toEqual(["missing_evidence"]);
    expect(result.citedEvidenceIds).toEqual([]);
  });
});
