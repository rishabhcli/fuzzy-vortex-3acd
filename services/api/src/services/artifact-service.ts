import { eq } from "drizzle-orm";
import type { Database } from "../db/client.js";
import {
  artifacts,
  changeRequests,
  classificationResults,
  evidenceSpans,
  requirementEdges,
  requirementNodes,
} from "../db/schema.js";
import { newId } from "../ids.js";
import { recordAudit } from "./audit.js";

export class NotFoundError extends Error {}
export class ConflictError extends Error {}

async function loadArtifactContext(db: Database, artifactId: string, projectId: string) {
  const [artifact] = await db.select().from(artifacts).where(eq(artifacts.id, artifactId));
  if (!artifact) throw new NotFoundError(`Artifact ${artifactId} not found`);

  const [classification] = await db
    .select()
    .from(classificationResults)
    .where(eq(classificationResults.id, artifact.classificationResultId));
  if (!classification)
    throw new NotFoundError(`Classification for artifact ${artifactId} not found`);

  const [changeRequest] = await db
    .select()
    .from(changeRequests)
    .where(eq(changeRequests.id, classification.changeRequestId));
  if (!changeRequest || changeRequest.projectId !== projectId) {
    throw new NotFoundError(`Artifact ${artifactId} not found in project ${projectId}`);
  }

  return { artifact, classification, changeRequest };
}

export async function editArtifact(
  db: Database,
  input: { projectId: string; artifactId: string; actorId: string; editedText: string },
): Promise<void> {
  await loadArtifactContext(db, input.artifactId, input.projectId);
  await db
    .update(artifacts)
    .set({ status: "edited", editedText: input.editedText })
    .where(eq(artifacts.id, input.artifactId));
  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "artifact_edited",
    entityType: "artifact",
    entityId: input.artifactId,
  });
}

export async function rejectArtifact(
  db: Database,
  input: { projectId: string; artifactId: string; actorId: string },
): Promise<void> {
  await loadArtifactContext(db, input.artifactId, input.projectId);
  await db.update(artifacts).set({ status: "rejected" }).where(eq(artifacts.id, input.artifactId));
  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "artifact_rejected",
    entityType: "artifact",
    entityId: input.artifactId,
  });
}

function summarize(text: string, max = 140): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max)}…` : oneLine;
}

export interface ApproveArtifactResult {
  newProposedNodeIds: string[];
}

/**
 * Approving a change_request_draft proposes a new deliverable + acceptance
 * test(s) as baseline-v2 candidates - still "proposed", still subject to
 * the ordinary graph review before a human can freeze baseline v2. Never
 * auto-approves them.
 */
export async function approveArtifact(
  db: Database,
  input: { projectId: string; artifactId: string; actorId: string },
): Promise<ApproveArtifactResult> {
  const { artifact, changeRequest } = await loadArtifactContext(
    db,
    input.artifactId,
    input.projectId,
  );
  if (artifact.status === "approved") {
    throw new ConflictError(`Artifact ${input.artifactId} is already approved`);
  }

  const approvedAt = new Date();
  await db
    .update(artifacts)
    .set({ status: "approved", approvedByActorId: input.actorId, approvedAt })
    .where(eq(artifacts.id, input.artifactId));

  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "artifact_approved",
    entityType: "artifact",
    entityId: input.artifactId,
  });

  const newProposedNodeIds: string[] = [];

  if (artifact.kind === "change_request_draft" && changeRequest.requestSourceVersionId) {
    const [span] = await db
      .select()
      .from(evidenceSpans)
      .where(eq(evidenceSpans.sourceVersionId, changeRequest.requestSourceVersionId))
      .limit(1);

    if (span) {
      const deliverableId = newId("node");
      await db.insert(requirementNodes).values({
        id: deliverableId,
        projectId: input.projectId,
        kind: "deliverable",
        label: summarize(changeRequest.requestText),
        value: { raw: changeRequest.requestText },
        status: "proposed",
        evidenceIds: [span.id],
        source: "human",
        version: 1,
        supersedesNodeId: null,
        createdByActorId: input.actorId,
      });
      newProposedNodeIds.push(deliverableId);

      for (const testText of artifact.proposedAcceptanceTests) {
        const testId = newId("node");
        await db.insert(requirementNodes).values({
          id: testId,
          projectId: input.projectId,
          kind: "acceptance_test",
          label: testText,
          value: null,
          status: "proposed",
          evidenceIds: [span.id],
          source: "human",
          version: 1,
          supersedesNodeId: null,
          createdByActorId: input.actorId,
        });
        newProposedNodeIds.push(testId);

        await db.insert(requirementEdges).values({
          id: newId("edge"),
          projectId: input.projectId,
          fromNodeId: deliverableId,
          relation: "has_test",
          toNodeId: testId,
          status: "proposed",
          evidenceIds: [],
          version: 1,
          createdByActorId: input.actorId,
        });
      }

      await recordAudit(db, {
        projectId: input.projectId,
        actorId: input.actorId,
        action: "baseline_v2_candidate_proposed",
        entityType: "artifact",
        entityId: input.artifactId,
        detail: { newProposedNodeIds },
      });
    }
  }

  return { newProposedNodeIds };
}
