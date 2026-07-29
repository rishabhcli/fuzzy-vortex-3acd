import { describe, expect, it } from "vitest";
import type { GraphNodeSummary } from "../types.js";
import { classifyFixture } from "./classify.js";

const exclusion: GraphNodeSummary = {
  id: "node_exclusion",
  kind: "exclusion",
  label: "Third-party identity providers and single sign-on (SSO) integrations of any kind.",
  value: null,
  status: "approved",
  evidenceQuotes: [
    "Excludes: Third-party identity providers and single sign-on (SSO) integrations of any kind.",
  ],
  evidenceIds: ["ev_exclusion"],
};

const deliverable: GraphNodeSummary = {
  id: "node_deliverable",
  kind: "deliverable",
  label: "Password-based login for portal users.",
  value: null,
  status: "approved",
  evidenceQuotes: ["Deliverable: Password-based login for portal users."],
  evidenceIds: ["ev_deliverable"],
};

describe("classifyFixture", () => {
  it("flags an enterprise SSO request as conflicting with the approved SSO exclusion", () => {
    const requestText =
      "We would also like to add enterprise SSO for all of our corporate clients so their employees can log in with their existing corporate identity provider.";

    const proposal = classifyFixture(requestText, [deliverable, exclusion]);
    const conflicting = proposal.dimensionAssessments.find((a) => a.conflictsWithExclusionLabel);

    expect(conflicting).toBeDefined();
    expect(conflicting?.conflictsWithExclusionLabel).toBe(exclusion.label);
    expect(conflicting?.citedQuotes).toEqual(exclusion.evidenceQuotes);
  });

  it("matches a request against the deliverable it is entailed by", () => {
    const requestText =
      "Please confirm password-based login for portal users is working before launch.";
    const proposal = classifyFixture(requestText, [deliverable, exclusion]);
    const matched = proposal.dimensionAssessments.find((a) => a.matchesApprovedNode);

    expect(matched).toBeDefined();
    expect(matched?.matchedNodeLabels).toContain(deliverable.label);
  });

  it("falls back to a new-capability assessment when nothing overlaps", () => {
    const requestText =
      "Can we add a public API so mobile partners can pull raw usage analytics events directly?";
    const proposal = classifyFixture(requestText, [deliverable, exclusion]);

    expect(
      proposal.dimensionAssessments.every(
        (a) => !a.matchesApprovedNode && !a.conflictsWithExclusionLabel,
      ),
    ).toBe(true);
  });
});
