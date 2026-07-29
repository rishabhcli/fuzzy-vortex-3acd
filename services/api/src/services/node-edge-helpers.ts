import { eq } from "drizzle-orm";
import type { RequirementEdge, RequirementNode } from "@scopesignal/contracts";
import type { GraphSnapshot } from "@scopesignal/graph";
import type { GraphNodeSummary } from "@scopesignal/models";
import type { Database } from "../db/client.js";
import { evidenceSpans, requirementEdges, requirementNodes } from "../db/schema.js";

function toNode(row: typeof requirementNodes.$inferSelect): RequirementNode {
  return {
    id: row.id,
    projectId: row.projectId,
    kind: row.kind as RequirementNode["kind"],
    label: row.label,
    value: row.value,
    status: row.status as RequirementNode["status"],
    evidenceIds: row.evidenceIds,
    source: row.source as RequirementNode["source"],
    version: row.version,
    supersedesNodeId: row.supersedesNodeId,
    createdAt: row.createdAt.toISOString(),
    createdByActorId: row.createdByActorId,
  };
}

function toEdge(row: typeof requirementEdges.$inferSelect): RequirementEdge {
  return {
    id: row.id,
    projectId: row.projectId,
    from: row.fromNodeId,
    relation: row.relation as RequirementEdge["relation"],
    to: row.toNodeId,
    status: row.status as RequirementEdge["status"],
    evidenceIds: row.evidenceIds,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    createdByActorId: row.createdByActorId,
  };
}

export async function loadGraphSnapshot(db: Database, projectId: string): Promise<GraphSnapshot> {
  const nodeRows = await db
    .select()
    .from(requirementNodes)
    .where(eq(requirementNodes.projectId, projectId));
  const edgeRows = await db
    .select()
    .from(requirementEdges)
    .where(eq(requirementEdges.projectId, projectId));
  return { nodes: nodeRows.map(toNode), edges: edgeRows.map(toEdge) };
}

export interface EvidenceSpanSummary {
  id: string;
  sourceVersionId: string;
  quote: string;
  locator: unknown;
}

/** All evidence spans for a project, keyed for cheap client-side lookup when rendering inline citations. */
export async function loadEvidenceSpans(
  db: Database,
  projectId: string,
): Promise<EvidenceSpanSummary[]> {
  const rows = await db.select().from(evidenceSpans).where(eq(evidenceSpans.projectId, projectId));
  return rows.map((r) => ({
    id: r.id,
    sourceVersionId: r.sourceVersionId,
    quote: r.quote,
    locator: r.locator,
  }));
}

/** Builds the quote-bearing node summaries the model provider needs, from approved nodes only. */
export async function loadApprovedNodeSummaries(
  db: Database,
  projectId: string,
): Promise<GraphNodeSummary[]> {
  const nodeRows = await db
    .select()
    .from(requirementNodes)
    .where(eq(requirementNodes.projectId, projectId));
  const spanRows = await db
    .select()
    .from(evidenceSpans)
    .where(eq(evidenceSpans.projectId, projectId));
  const spanById = new Map(spanRows.map((s) => [s.id, s]));

  return nodeRows
    .filter((n) => n.status === "approved")
    .map((n) => {
      const evidenceIds = n.evidenceIds.filter((id) => spanById.has(id));
      return {
        id: n.id,
        kind: n.kind as GraphNodeSummary["kind"],
        label: n.label,
        value: n.value,
        status: n.status as GraphNodeSummary["status"],
        evidenceIds,
        evidenceQuotes: evidenceIds.map((id) => spanById.get(id)!.quote),
      };
    });
}
