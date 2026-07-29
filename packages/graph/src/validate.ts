import type { ValidationFinding } from "@scopesignal/contracts";
import type { GraphSnapshot } from "./types.js";
import { ALL_RULES } from "./rules.js";

export interface GraphValidationResult {
  findings: ValidationFinding[];
  blockersResolved: boolean;
}

/**
 * Runs every deterministic invariant rule and reports whether any blocker
 * findings remain unacknowledged. Models may explain a finding but cannot
 * clear a blocker themselves - only this function (fed reviewer actions)
 * decides whether a baseline freeze may proceed.
 */
export function validateGraph(
  graph: GraphSnapshot,
  acknowledgedFindingIds: ReadonlySet<string> = new Set(),
): GraphValidationResult {
  const findings = ALL_RULES.flatMap((rule) => rule(graph)).map((f) => ({
    ...f,
    acknowledged: acknowledgedFindingIds.has(f.id),
  }));

  const blockersResolved = findings
    .filter((f) => f.severity === "blocker")
    .every((f) => f.acknowledged);

  return { findings, blockersResolved };
}
