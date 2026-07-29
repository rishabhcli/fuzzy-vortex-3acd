import { validateGraph } from "@scopesignal/graph";
import type { ValidationFinding } from "@scopesignal/contracts";
import { and, eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { findingAcknowledgments, requirementEdges, requirementNodes } from "../db/schema.js";
import { recordAudit } from "./audit.js";
import { loadGraphSnapshot } from "./node-edge-helpers.js";

export class NotFoundError extends Error {}

export type NodeDecision = "approved" | "rejected";

export async function decideNode(
  db: Database,
  input: { projectId: string; nodeId: string; actorId: string; decision: NodeDecision },
): Promise<void> {
  const [node] = await db
    .select()
    .from(requirementNodes)
    .where(
      and(eq(requirementNodes.id, input.nodeId), eq(requirementNodes.projectId, input.projectId)),
    );
  if (!node)
    throw new NotFoundError(`Node ${input.nodeId} not found in project ${input.projectId}`);

  await db
    .update(requirementNodes)
    .set({ status: input.decision })
    .where(eq(requirementNodes.id, input.nodeId));
  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: `node_${input.decision}`,
    entityType: "requirement_node",
    entityId: input.nodeId,
  });
}

export async function decideEdge(
  db: Database,
  input: { projectId: string; edgeId: string; actorId: string; decision: NodeDecision },
): Promise<void> {
  const [edge] = await db
    .select()
    .from(requirementEdges)
    .where(
      and(eq(requirementEdges.id, input.edgeId), eq(requirementEdges.projectId, input.projectId)),
    );
  if (!edge)
    throw new NotFoundError(`Edge ${input.edgeId} not found in project ${input.projectId}`);

  await db
    .update(requirementEdges)
    .set({ status: input.decision })
    .where(eq(requirementEdges.id, input.edgeId));
  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: `edge_${input.decision}`,
    entityType: "requirement_edge",
    entityId: input.edgeId,
  });
}

export async function acknowledgeFinding(
  db: Database,
  input: { projectId: string; findingId: string; actorId: string },
): Promise<void> {
  await db
    .insert(findingAcknowledgments)
    .values({
      projectId: input.projectId,
      findingId: input.findingId,
      acknowledgedByActorId: input.actorId,
    })
    .onConflictDoNothing();
  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "finding_acknowledged",
    entityType: "validation_finding",
    entityId: input.findingId,
  });
}

export interface GraphReview {
  findings: ValidationFinding[];
  blockersResolved: boolean;
}

export async function reviewGraph(db: Database, projectId: string): Promise<GraphReview> {
  const snapshot = await loadGraphSnapshot(db, projectId);
  const acknowledgedRows = await db
    .select()
    .from(findingAcknowledgments)
    .where(eq(findingAcknowledgments.projectId, projectId));
  const acknowledged = new Set(acknowledgedRows.map((r) => r.findingId));
  const { findings, blockersResolved } = validateGraph(snapshot, acknowledged);
  return { findings, blockersResolved };
}
