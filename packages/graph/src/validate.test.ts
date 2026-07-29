import { describe, expect, it } from "vitest";
import type { RequirementEdge, RequirementNode } from "@scopesignal/contracts";
import { validateGraph } from "./index.js";

let counter = 0;
function node(
  partial: Partial<RequirementNode> & Pick<RequirementNode, "kind" | "label">,
): RequirementNode {
  counter += 1;
  return {
    id: `node_${counter}`,
    projectId: "proj_1",
    value: null,
    status: "approved",
    evidenceIds: ["ev_1"],
    source: "model",
    version: 1,
    supersedesNodeId: null,
    createdAt: "2026-07-20T00:00:00.000Z",
    createdByActorId: "actor_1",
    ...partial,
  };
}

function edge(
  partial: Partial<RequirementEdge> & Pick<RequirementEdge, "from" | "relation" | "to">,
): RequirementEdge {
  counter += 1;
  return {
    id: `edge_${counter}`,
    projectId: "proj_1",
    status: "approved",
    evidenceIds: ["ev_1"],
    version: 1,
    createdAt: "2026-07-20T00:00:00.000Z",
    createdByActorId: "actor_1",
    ...partial,
  };
}

describe("validateGraph", () => {
  it("blocks a deliverable with no linked acceptance test", () => {
    const deliverable = node({ kind: "deliverable", label: "Password login" });
    const result = validateGraph({ nodes: [deliverable], edges: [] });

    expect(result.blockersResolved).toBe(false);
    expect(result.findings.some((f) => f.ruleId === "missing_acceptance_test")).toBe(true);
  });

  it("passes when the deliverable has a linked, concrete acceptance test", () => {
    const deliverable = node({ kind: "deliverable", label: "Password login" });
    const test = node({ kind: "acceptance_test", label: "User can log in with a valid password" });
    const link = edge({ from: deliverable.id, relation: "has_test", to: test.id });

    const result = validateGraph({ nodes: [deliverable, test], edges: [link] });

    expect(result.findings.some((f) => f.severity === "blocker")).toBe(false);
    expect(result.blockersResolved).toBe(true);
  });

  it("flags vague acceptance-test language", () => {
    const deliverable = node({ kind: "deliverable", label: "Password login" });
    const test = node({ kind: "acceptance_test", label: "Login works reasonable well" });
    const link = edge({ from: deliverable.id, relation: "has_test", to: test.id });

    const result = validateGraph({ nodes: [deliverable, test], edges: [link] });

    expect(result.findings.some((f) => f.ruleId === "vague_acceptance_test")).toBe(true);
  });

  it("detects a dependency cycle", () => {
    const a = node({ kind: "deliverable", label: "A" });
    const b = node({ kind: "deliverable", label: "B" });
    const edges = [
      edge({ from: a.id, relation: "depends_on", to: b.id }),
      edge({ from: b.id, relation: "depends_on", to: a.id }),
    ];

    const result = validateGraph({ nodes: [a, b], edges });

    expect(result.findings.some((f) => f.ruleId === "dependency_cycle")).toBe(true);
    expect(result.blockersResolved).toBe(false);
  });

  it("flags conflicting values for the same dated subject", () => {
    const dateA = node({
      kind: "date",
      label: "Deadline: launch = 2026-09-01",
      value: { subject: "launch", normalized: "2026-09-01" },
    });
    const dateB = node({
      kind: "date",
      label: "Deadline: launch = 2026-10-15",
      value: { subject: "launch", normalized: "2026-10-15" },
    });

    const result = validateGraph({ nodes: [dateA, dateB], edges: [] });

    expect(result.findings.some((f) => f.ruleId === "conflicting_values")).toBe(true);
  });

  it("requires an owner to be sourced or human-assigned", () => {
    const modelOwner = node({ kind: "owner", label: "Jane Doe", evidenceIds: [], source: "model" });
    const humanOwner = node({ kind: "owner", label: "Jane Doe", evidenceIds: [], source: "human" });

    const modelResult = validateGraph({ nodes: [modelOwner], edges: [] });
    const humanResult = validateGraph({ nodes: [humanOwner], edges: [] });

    expect(modelResult.findings.some((f) => f.ruleId === "unsourced_owner")).toBe(true);
    expect(humanResult.findings.some((f) => f.ruleId === "unsourced_owner")).toBe(false);
  });

  it("blocks a deliverable that silently conflicts with an approved exclusion", () => {
    const exclusion = node({
      kind: "exclusion",
      label: "third-party SSO",
      status: "approved",
      value: { subject: "third-party sso" },
    });
    const deliverable = node({
      kind: "deliverable",
      label: "enterprise third-party SSO integration",
      value: { subject: "third-party sso" },
    });

    const conflicting = validateGraph({ nodes: [exclusion, deliverable], edges: [] });
    expect(conflicting.findings.some((f) => f.ruleId === "exclusion_override")).toBe(true);

    const acknowledged = edge({ from: deliverable.id, relation: "excluded_by", to: exclusion.id });
    const resolved = validateGraph({ nodes: [exclusion, deliverable], edges: [acknowledged] });
    expect(resolved.findings.some((f) => f.ruleId === "exclusion_override")).toBe(false);
  });

  it("acknowledged blockers no longer block freeze", () => {
    const deliverable = node({ kind: "deliverable", label: "Password login" });
    const first = validateGraph({ nodes: [deliverable], edges: [] });
    const blockerId = first.findings.find((f) => f.ruleId === "missing_acceptance_test")!.id;

    const second = validateGraph({ nodes: [deliverable], edges: [] }, new Set([blockerId]));
    expect(second.blockersResolved).toBe(true);
  });
});
