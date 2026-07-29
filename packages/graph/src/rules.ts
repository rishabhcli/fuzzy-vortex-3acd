import type { RequirementEdge, RequirementNode, ValidationFinding } from "@scopesignal/contracts";
import type { GraphSnapshot } from "./types.js";
import { findingId } from "./types.js";

function isLive(status: RequirementNode["status"] | RequirementEdge["status"]): boolean {
  return status === "approved" || status === "proposed";
}

function finding(
  ruleId: string,
  severity: ValidationFinding["severity"],
  message: string,
  parts: Partial<Pick<ValidationFinding, "nodeIds" | "edgeIds" | "evidenceIds">> = {},
): ValidationFinding {
  return {
    id: findingId(ruleId, { nodeIds: parts.nodeIds, edgeIds: parts.edgeIds }),
    ruleId,
    severity,
    message,
    nodeIds: parts.nodeIds ?? [],
    edgeIds: parts.edgeIds ?? [],
    evidenceIds: parts.evidenceIds ?? [],
    acknowledged: false,
    acknowledgedByActorId: null,
  };
}

/** R1: every deliverable should have an acceptance test, or an explicit missing-test warning is raised. */
export function ruleMissingAcceptanceTest(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const deliverables = graph.nodes.filter((n) => n.kind === "deliverable" && isLive(n.status));
  for (const deliverable of deliverables) {
    const hasTest = graph.edges.some(
      (e) => isLive(e.status) && e.relation === "has_test" && e.from === deliverable.id,
    );
    if (!hasTest) {
      findings.push(
        finding(
          "missing_acceptance_test",
          "blocker",
          `Deliverable "${deliverable.label}" has no linked acceptance test.`,
          { nodeIds: [deliverable.id] },
        ),
      );
    }
  }
  return findings;
}

const VAGUE_ACCEPTANCE_PHRASES = [
  /\bworks well\b/i,
  /\bas needed\b/i,
  /\breasonable\b/i,
  /\bbasic\b/i,
  /\bappropriate(ly)?\b/i,
  /\betc\.?\b/i,
];

/** R2: acceptance tests must link to a live deliverable and avoid vague, untestable phrasing. */
export function ruleWeakAcceptanceTest(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const tests = graph.nodes.filter((n) => n.kind === "acceptance_test" && isLive(n.status));
  for (const test of tests) {
    const linkedEdge = graph.edges.find(
      (e) => isLive(e.status) && e.relation === "has_test" && e.to === test.id,
    );
    if (!linkedEdge) {
      findings.push(
        finding(
          "orphan_acceptance_test",
          "blocker",
          `Acceptance test "${test.label}" is not linked to any deliverable.`,
          { nodeIds: [test.id] },
        ),
      );
    }
    if (VAGUE_ACCEPTANCE_PHRASES.some((re) => re.test(test.label))) {
      findings.push(
        finding(
          "vague_acceptance_test",
          "warning",
          `Acceptance test "${test.label}" uses untestable language and needs a concrete criterion.`,
          { nodeIds: [test.id] },
        ),
      );
    }
  }
  return findings;
}

/** R3: dependency cycles among depends_on edges are flagged unless annotated with an explanation. */
export function ruleDependencyCycles(graph: GraphSnapshot): ValidationFinding[] {
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (!isLive(edge.status) || edge.relation !== "depends_on") continue;
    const list = adjacency.get(edge.from) ?? [];
    list.push(edge.to);
    adjacency.set(edge.from, list);
  }

  const findings: ValidationFinding[] = [];
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function visit(nodeId: string): void {
    if (visited.has(nodeId)) return;
    if (visiting.has(nodeId)) {
      const cycleStart = stack.indexOf(nodeId);
      const cycle = stack.slice(cycleStart).concat(nodeId);
      findings.push(
        finding(
          "dependency_cycle",
          "blocker",
          `Dependency cycle detected: ${cycle.join(" -> ")}.`,
          { nodeIds: Array.from(new Set(cycle)) },
        ),
      );
      return;
    }
    visiting.add(nodeId);
    stack.push(nodeId);
    for (const next of adjacency.get(nodeId) ?? []) visit(next);
    stack.pop();
    visiting.delete(nodeId);
    visited.add(nodeId);
  }

  for (const nodeId of adjacency.keys()) visit(nodeId);
  return findings;
}

/** R4: nodes sharing a subject key (date/constraint/definition) but conflicting normalized values are surfaced. */
export function ruleConflictingValues(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const byKindAndSubject = new Map<string, RequirementNode[]>();

  for (const node of graph.nodes) {
    if (!isLive(node.status)) continue;
    if (node.kind !== "date" && node.kind !== "constraint" && node.kind !== "definition") continue;
    const subject = extractSubjectKey(node);
    if (!subject) continue;
    const key = `${node.kind}:${subject}`;
    const list = byKindAndSubject.get(key) ?? [];
    list.push(node);
    byKindAndSubject.set(key, list);
  }

  for (const [key, nodes] of byKindAndSubject) {
    const distinctValues = new Set(nodes.map((n) => JSON.stringify(normalizeValue(n.value))));
    if (distinctValues.size > 1) {
      findings.push(
        finding(
          "conflicting_values",
          "blocker",
          `Conflicting values for "${key}": ${nodes.map((n) => n.label).join(" vs. ")}.`,
          { nodeIds: nodes.map((n) => n.id) },
        ),
      );
    }
  }
  return findings;
}

function extractSubjectKey(node: RequirementNode): string | null {
  const value = node.value as { subject?: string } | undefined;
  return value?.subject ?? null;
}

function normalizeValue(value: unknown): unknown {
  if (value && typeof value === "object" && "normalized" in (value as Record<string, unknown>)) {
    return (value as Record<string, unknown>).normalized;
  }
  return value;
}

/** R5: owner nodes must carry evidence or be explicitly human-assigned. */
export function ruleUnsourcedOwner(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const owners = graph.nodes.filter((n) => n.kind === "owner" && isLive(n.status));
  for (const owner of owners) {
    const hasEvidence = owner.evidenceIds.length > 0;
    const isHumanAssigned = owner.source === "human";
    if (!hasEvidence && !isHumanAssigned) {
      findings.push(
        finding(
          "unsourced_owner",
          "blocker",
          `Owner "${owner.label}" has no source citation and was not human-assigned.`,
          { nodeIds: [owner.id] },
        ),
      );
    }
  }
  return findings;
}

/** R6: an approved exclusion cannot be silently contradicted by a later proposed node on the same subject. */
export function ruleExclusionOverride(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const exclusions = graph.nodes.filter((n) => n.kind === "exclusion" && n.status === "approved");
  const deliverables = graph.nodes.filter(
    (n) => n.kind === "deliverable" && isLive(n.status) && n.status !== "superseded",
  );

  for (const exclusion of exclusions) {
    const excludedSubject = extractSubjectKey(exclusion) ?? exclusion.label.toLowerCase();
    for (const deliverable of deliverables) {
      const subject = extractSubjectKey(deliverable) ?? deliverable.label.toLowerCase();
      const conflicts = subject.includes(excludedSubject) || excludedSubject.includes(subject);
      if (!conflicts) continue;

      const overrideAcknowledged = graph.edges.some(
        (e) =>
          isLive(e.status) &&
          e.relation === "excluded_by" &&
          e.from === deliverable.id &&
          e.to === exclusion.id,
      );
      if (!overrideAcknowledged) {
        findings.push(
          finding(
            "exclusion_override",
            "blocker",
            `Deliverable "${deliverable.label}" appears to conflict with approved exclusion "${exclusion.label}" without an acknowledged override edge.`,
            { nodeIds: [deliverable.id, exclusion.id] },
          ),
        );
      }
    }
  }
  return findings;
}

/** R8: edges may not reference a node that has been rejected or does not exist, without themselves being superseded. */
export function ruleDanglingRelations(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  for (const edge of graph.edges) {
    if (!isLive(edge.status)) continue;
    const from = nodeById.get(edge.from);
    const to = nodeById.get(edge.to);
    if (!from || !to) {
      findings.push(
        finding(
          "dangling_relation",
          "blocker",
          `Edge ${edge.id} references a node that does not exist in this project.`,
          { edgeIds: [edge.id] },
        ),
      );
      continue;
    }
    if (from.status === "rejected" || to.status === "rejected") {
      findings.push(
        finding(
          "dangling_relation",
          "blocker",
          `Edge ${edge.id} (${edge.relation}) references a rejected node.`,
          { edgeIds: [edge.id], nodeIds: [from.id, to.id] },
        ),
      );
    }
  }
  return findings;
}

const VAGUE_TERM_PATTERN = /\b(reasonable|as needed|basic|standard|appropriate|etc\.?)\b/i;

/** R9: undefined or vague terms in approved/proposed node labels get a clarification warning. */
export function ruleVagueTerms(graph: GraphSnapshot): ValidationFinding[] {
  const findings: ValidationFinding[] = [];
  for (const node of graph.nodes) {
    if (!isLive(node.status)) continue;
    if (VAGUE_TERM_PATTERN.test(node.label)) {
      const hasDefinition = graph.edges.some(
        (e) => isLive(e.status) && e.relation === "defines" && e.to === node.id,
      );
      if (!hasDefinition) {
        findings.push(
          finding(
            "vague_term",
            "warning",
            `"${node.label}" uses undefined/vague language and has no linked definition.`,
            { nodeIds: [node.id] },
          ),
        );
      }
    }
  }
  return findings;
}

export const ALL_RULES = [
  ruleMissingAcceptanceTest,
  ruleWeakAcceptanceTest,
  ruleDependencyCycles,
  ruleConflictingValues,
  ruleUnsourcedOwner,
  ruleExclusionOverride,
  ruleDanglingRelations,
  ruleVagueTerms,
] as const;
