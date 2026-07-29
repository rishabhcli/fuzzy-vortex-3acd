import { desc, eq, inArray } from "drizzle-orm";
import type { BaselineVersion, ValidationFinding } from "@scopesignal/contracts";
import type { Database } from "../db/client.js";
import { baselines, evidenceSpans, sourceVersions } from "../db/schema.js";
import { newId } from "../ids.js";
import { recordAudit } from "./audit.js";
import { reviewGraph } from "./graph-service.js";
import { loadGraphSnapshot } from "./node-edge-helpers.js";

export class BaselineBlockedError extends Error {
  constructor(public readonly blockers: ValidationFinding[]) {
    super("Baseline freeze blocked by unresolved findings");
  }
}

export class UnreviewedProposalsError extends Error {
  constructor(
    public readonly pendingNodeIds: string[],
    public readonly pendingEdgeIds: string[],
  ) {
    super(
      "Baseline freeze blocked: every proposed node and edge must be approved or rejected first",
    );
  }
}

function toBaselineVersion(row: typeof baselines.$inferSelect): BaselineVersion {
  return {
    id: row.id,
    projectId: row.projectId,
    versionNumber: row.versionNumber,
    parentBaselineId: row.parentBaselineId,
    approvedNodeVersionIds: row.approvedNodeVersionIds,
    approvedEdgeVersionIds: row.approvedEdgeVersionIds,
    sourceVersionHashes: row.sourceVersionHashes,
    findings: row.findings as ValidationFinding[],
    acknowledgedWarningIds: row.acknowledgedWarningIds,
    diffSummary: row.diffSummary as BaselineVersion["diffSummary"],
    frozenAt: row.frozenAt.toISOString(),
    frozenByActorId: row.frozenByActorId,
  };
}

export async function latestBaseline(
  db: Database,
  projectId: string,
): Promise<BaselineVersion | null> {
  const [row] = await db
    .select()
    .from(baselines)
    .where(eq(baselines.projectId, projectId))
    .orderBy(desc(baselines.versionNumber))
    .limit(1);
  return row ? toBaselineVersion(row) : null;
}

export async function getBaseline(
  db: Database,
  projectId: string,
  baselineId: string,
): Promise<BaselineVersion | null> {
  const [row] = await db.select().from(baselines).where(eq(baselines.id, baselineId));
  return row && row.projectId === projectId ? toBaselineVersion(row) : null;
}

export async function freezeBaseline(
  db: Database,
  input: { projectId: string; actorId: string },
): Promise<BaselineVersion> {
  const snapshot = await loadGraphSnapshot(db, input.projectId);

  // A "proposed" node is structurally valid (it can satisfy graph invariants
  // just fine) but has never been through human review - freezing must not
  // silently skip it. Every proposal has to be explicitly approved or
  // rejected before a baseline can be cut (PLAN.md #7-8).
  const pendingNodeIds = snapshot.nodes.filter((n) => n.status === "proposed").map((n) => n.id);
  const pendingEdgeIds = snapshot.edges.filter((e) => e.status === "proposed").map((e) => e.id);
  if (pendingNodeIds.length > 0 || pendingEdgeIds.length > 0) {
    throw new UnreviewedProposalsError(pendingNodeIds, pendingEdgeIds);
  }

  const review = await reviewGraph(db, input.projectId);
  if (!review.blockersResolved) {
    const unresolved = review.findings.filter((f) => f.severity === "blocker" && !f.acknowledged);
    throw new BaselineBlockedError(unresolved);
  }

  const approvedNodes = snapshot.nodes.filter((n) => n.status === "approved");
  const approvedEdges = snapshot.edges.filter((e) => e.status === "approved");

  const parent = await latestBaseline(db, input.projectId);
  const parentNodeIds = new Set(parent?.approvedNodeVersionIds ?? []);
  const parentEdgeIds = new Set(parent?.approvedEdgeVersionIds ?? []);
  const currentNodeIds = new Set(approvedNodes.map((n) => n.id));
  const currentEdgeIds = new Set(approvedEdges.map((e) => e.id));

  const diffSummary = {
    addedNodeIds: approvedNodes.filter((n) => !parentNodeIds.has(n.id)).map((n) => n.id),
    changedNodeIds: [] as string[],
    removedNodeIds: [...parentNodeIds].filter((id) => !currentNodeIds.has(id)),
    addedEdgeIds: approvedEdges.filter((e) => !parentEdgeIds.has(e.id)).map((e) => e.id),
    changedEdgeIds: [] as string[],
    removedEdgeIds: [...parentEdgeIds].filter((id) => !currentEdgeIds.has(id)),
  };

  const evidenceIds = Array.from(new Set(approvedNodes.flatMap((n) => n.evidenceIds)));
  const spanRows = evidenceIds.length
    ? await db.select().from(evidenceSpans).where(inArray(evidenceSpans.id, evidenceIds))
    : [];
  const sourceVersionIds = Array.from(new Set(spanRows.map((s) => s.sourceVersionId)));
  const sourceRows = sourceVersionIds.length
    ? await db.select().from(sourceVersions).where(inArray(sourceVersions.id, sourceVersionIds))
    : [];
  const sourceVersionHashes = Object.fromEntries(sourceRows.map((s) => [s.id, s.sha256]));

  const acknowledgedWarningIds = review.findings.filter((f) => f.acknowledged).map((f) => f.id);

  const id = newId("baseline");
  const versionNumber = (parent?.versionNumber ?? 0) + 1;

  await db.insert(baselines).values({
    id,
    projectId: input.projectId,
    versionNumber,
    parentBaselineId: parent?.id ?? null,
    approvedNodeVersionIds: approvedNodes.map((n) => n.id),
    approvedEdgeVersionIds: approvedEdges.map((e) => e.id),
    sourceVersionHashes,
    findings: review.findings,
    acknowledgedWarningIds,
    diffSummary,
    frozenByActorId: input.actorId,
  });

  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "baseline_frozen",
    entityType: "baseline",
    entityId: id,
    detail: { versionNumber, diffSummary },
  });

  const created = await getBaseline(db, input.projectId, id);
  if (!created) throw new Error("Baseline was inserted but could not be reloaded");
  return created;
}
