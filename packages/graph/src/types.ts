import type { RequirementEdge, RequirementNode } from "@scopesignal/contracts";

export type ApprovableStatusFilter = "approved" | "proposed" | "all";

export interface GraphSnapshot {
  nodes: RequirementNode[];
  edges: RequirementEdge[];
}

/**
 * Content-addressed, not a counter: the same rule violation on the same
 * nodes/edges must produce the same ID across repeated validation runs, or
 * a reviewer's prior acknowledgment (tracked by finding ID) would silently
 * stop applying the next time the graph is validated.
 */
export function findingId(
  ruleId: string,
  parts: { nodeIds?: string[] | undefined; edgeIds?: string[] | undefined } = {},
): string {
  const key = [...(parts.nodeIds ?? []), ...(parts.edgeIds ?? [])].sort().join("|") || "global";
  return `finding_${ruleId}_${key}`;
}
