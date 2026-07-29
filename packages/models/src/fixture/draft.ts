import type { ArtifactProposal, GraphNodeSummary } from "../types.js";
import { FIXTURE_MODEL_VERSION, MODEL_PROMPT_VERSION } from "../types.js";

function truncate(text: string, n = 140): string {
  return text.length > n ? `${text.slice(0, n)}…` : text;
}

/**
 * No field here can express a price, legal conclusion, staffing commitment,
 * or delivery date - there is nothing in ArtifactProposal for those, by
 * design (see contracts ArtifactDraft.containsPriceOrLegalCommitment).
 */
export function draftFixtureArtifact(input: {
  requestText: string;
  label: "included" | "ambiguous" | "out_of_baseline";
  affectedNodes: GraphNodeSummary[];
}): ArtifactProposal {
  const base = {
    modelVersion: FIXTURE_MODEL_VERSION,
    promptVersion: MODEL_PROMPT_VERSION,
    isFixtureMode: true,
  };

  if (input.label === "included") {
    return {
      ...base,
      summary: `This request is covered by the approved baseline (${
        input.affectedNodes.map((n) => n.label).join(", ") || "existing deliverables"
      }). No new acceptance tests are required.`,
      proposedAcceptanceTests: [],
      openDecisions: [],
      rollbackNote: null,
    };
  }

  if (input.label === "ambiguous") {
    return {
      ...base,
      summary: `The request "${truncate(input.requestText)}" cannot be classified with confidence against the frozen baseline. Evidence is incomplete or terms are undefined.`,
      proposedAcceptanceTests: [],
      openDecisions: input.affectedNodes.length
        ? input.affectedNodes.map((n) => `Clarify how "${n.label}" relates to this request.`)
        : ["Clarify the undefined term(s) in this request before proceeding."],
      rollbackNote: null,
    };
  }

  return {
    ...base,
    summary: `The request "${truncate(input.requestText)}" introduces capability not present in the frozen baseline${
      input.affectedNodes.length
        ? ` and affects: ${input.affectedNodes.map((n) => n.label).join(", ")}`
        : ""
    }.`,
    proposedAcceptanceTests: [
      `Define and approve an acceptance test covering: ${truncate(input.requestText)}`,
    ],
    openDecisions: [
      "Confirm scope and ownership before implementation begins.",
      "Determine whether this supersedes an existing exclusion.",
    ],
    rollbackNote:
      "If declined, the baseline remains unchanged and the request is recorded as rejected with rationale.",
  };
}
