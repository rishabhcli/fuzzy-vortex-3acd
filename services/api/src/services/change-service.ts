import type { ArtifactKind, ClassificationResult } from "@scopesignal/contracts";
import { applyChangePolicy } from "@scopesignal/classification";
import { sha256Hex } from "@scopesignal/evidence";
import { locateBlockForOffset } from "@scopesignal/ingestion";
import type { ModelProvider } from "@scopesignal/models";
import type { Database } from "../db/client.js";
import { artifacts, changeRequests, classificationResults, evidenceSpans } from "../db/schema.js";
import { newId } from "../ids.js";
import type { ObjectStorage } from "../object-storage.js";
import { recordAudit } from "./audit.js";
import { latestBaseline } from "./baseline-service.js";
import { ingestPlainSource } from "./ingestion-service.js";
import { loadApprovedNodeSummaries } from "./node-edge-helpers.js";

export class NoBaselineError extends Error {}

export interface SubmitChangeRequestInput {
  projectId: string;
  actorId: string;
  requestText: string;
}

export interface SubmitChangeRequestResult {
  changeRequestId: string;
  requestSourceVersionId: string;
  classification: ClassificationResult;
  artifact: {
    id: string;
    kind: ArtifactKind;
    summary: string;
    proposedAcceptanceTests: string[];
    openDecisions: string[];
    rollbackNote: string | null;
    status: string;
  };
}

function artifactKindForLabel(label: ClassificationResult["label"]): ArtifactKind {
  if (label === "included") return "confirmation";
  if (label === "ambiguous") return "clarification";
  return "change_request_draft";
}

export async function submitChangeRequest(
  db: Database,
  storage: ObjectStorage,
  provider: ModelProvider,
  input: SubmitChangeRequestInput,
): Promise<SubmitChangeRequestResult> {
  const baseline = await latestBaseline(db, input.projectId);
  if (!baseline) {
    throw new NoBaselineError(`Project ${input.projectId} has no frozen baseline yet`);
  }

  const buffer = Buffer.from(input.requestText, "utf-8");
  const { sourceVersion, blocks } = await ingestPlainSource(db, storage, {
    projectId: input.projectId,
    actorId: input.actorId,
    kind: "message",
    filename: `change-request-${Date.now()}.txt`,
    mimeType: "text/plain",
    buffer,
  });

  const wholeQuote = sourceVersion.canonicalText;
  const requestSpanId = newId("span");
  await db.insert(evidenceSpans).values({
    id: requestSpanId,
    projectId: input.projectId,
    sourceVersionId: sourceVersion.id,
    canonicalStart: 0,
    canonicalEnd: wholeQuote.length,
    quote: wholeQuote,
    quoteSha256: sha256Hex(wholeQuote),
    locator: locateBlockForOffset(blocks, 0) ?? { blockId: "unknown", paragraph: 0 },
  });

  const approvedNodes = await loadApprovedNodeSummaries(db, input.projectId);
  const proposal = await provider.classifyChange({ requestText: input.requestText, approvedNodes });

  const changeRequestId = newId("cr");
  await db.insert(changeRequests).values({
    id: changeRequestId,
    projectId: input.projectId,
    baselineId: baseline.id,
    requestText: input.requestText,
    requestSourceVersionId: sourceVersion.id,
    submittedByActorId: input.actorId,
  });

  const classificationId = newId("classification");
  const classification = applyChangePolicy({
    id: classificationId,
    changeRequestId,
    baselineId: baseline.id,
    proposal,
    approvedNodes,
    createdAt: new Date().toISOString(),
  });

  await db.insert(classificationResults).values({
    id: classification.id,
    changeRequestId: classification.changeRequestId,
    baselineId: classification.baselineId,
    label: classification.label,
    materialDimensions: classification.materialDimensions,
    affectedNodeIds: classification.affectedNodeIds,
    citedEvidenceIds: classification.citedEvidenceIds,
    reasonCodes: classification.reasonCodes,
    missingFacts: classification.missingFacts,
    topClarification: classification.topClarification,
    modelVersion: classification.modelVersion,
    promptVersion: classification.promptVersion,
    schemaVersion: classification.schemaVersion,
    rulesetVersion: classification.rulesetVersion,
    isFixtureMode: classification.isFixtureMode,
  });

  const affectedNodes = approvedNodes.filter((n) => classification.affectedNodeIds.includes(n.id));
  const draft = await provider.draftArtifact({
    requestText: input.requestText,
    label: classification.label,
    affectedNodes,
  });

  const artifactId = newId("artifact");
  const kind = artifactKindForLabel(classification.label);
  await db.insert(artifacts).values({
    id: artifactId,
    classificationResultId: classification.id,
    kind,
    summary: draft.summary,
    affectedDeliverableIds: affectedNodes.filter((n) => n.kind === "deliverable").map((n) => n.id),
    affectedDependencyIds: affectedNodes.filter((n) => n.kind === "dependency").map((n) => n.id),
    proposedAcceptanceTests: draft.proposedAcceptanceTests,
    openDecisions: draft.openDecisions,
    rollbackNote: draft.rollbackNote,
    status: "draft",
  });

  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "change_request_classified",
    entityType: "change_request",
    entityId: changeRequestId,
    detail: {
      label: classification.label,
      reasonCodes: classification.reasonCodes,
      isFixtureMode: classification.isFixtureMode,
    },
  });

  return {
    changeRequestId,
    requestSourceVersionId: sourceVersion.id,
    classification,
    artifact: {
      id: artifactId,
      kind,
      summary: draft.summary,
      proposedAcceptanceTests: draft.proposedAcceptanceTests,
      openDecisions: draft.openDecisions,
      rollbackNote: draft.rollbackNote,
      status: "draft",
    },
  };
}
