import { and, desc, eq } from "drizzle-orm";
import type { SourceDocumentVersion, SourceKind } from "@scopesignal/contracts";
import { sha256Hex, verifySpan } from "@scopesignal/evidence";
import {
  ingestSource as runIngestion,
  locateBlockForOffset,
  type ParsedBlock,
} from "@scopesignal/ingestion";
import type { ModelProvider } from "@scopesignal/models";
import type { Database } from "../db/client.js";
import { evidenceSpans, requirementEdges, requirementNodes, sourceVersions } from "../db/schema.js";
import { newId } from "../ids.js";
import type { ObjectStorage } from "../object-storage.js";
import { recordAudit } from "./audit.js";

export interface PlainSourceInput {
  projectId: string;
  actorId: string;
  kind: SourceKind;
  filename: string;
  mimeType: string;
  buffer: Buffer;
  sourceId?: string;
}

export interface PlainSourceResult {
  sourceVersion: SourceDocumentVersion;
  blocks: ParsedBlock[];
}

/** Parses and persists an immutable source version without running extraction. */
export async function ingestPlainSource(
  db: Database,
  storage: ObjectStorage,
  input: PlainSourceInput,
): Promise<PlainSourceResult> {
  const parsed = await runIngestion({
    kind: input.kind,
    filename: input.filename,
    mimeType: input.mimeType,
    buffer: input.buffer,
  });

  const sourceId = input.sourceId ?? newId("src");
  const previous = await db
    .select()
    .from(sourceVersions)
    .where(
      and(eq(sourceVersions.projectId, input.projectId), eq(sourceVersions.sourceId, sourceId)),
    )
    .orderBy(desc(sourceVersions.versionNumber))
    .limit(1);

  const versionNumber = (previous[0]?.versionNumber ?? 0) + 1;
  const objectStorageKey = `${input.projectId}/${sourceId}/v${versionNumber}/${input.filename}`;
  await storage.put(objectStorageKey, input.buffer);

  const sourceVersionId = newId("sv");
  const importedAt = new Date();

  await db.insert(sourceVersions).values({
    id: sourceVersionId,
    projectId: input.projectId,
    sourceId,
    versionNumber,
    parentVersionId: previous[0]?.id ?? null,
    kind: input.kind,
    title: input.filename,
    originalFilename: input.filename,
    mimeType: input.mimeType,
    byteSize: parsed.byteSize,
    sha256: parsed.sha256,
    parserName: parsed.parserName,
    parserVersion: parsed.parserVersion,
    importedAt,
    importedByActorId: input.actorId,
    objectStorageKey,
    blockMap: parsed.blockMap,
    qualityWarnings: parsed.qualityWarnings,
    canonicalText: parsed.canonicalText,
  });

  const sourceVersion: SourceDocumentVersion = {
    id: sourceVersionId,
    projectId: input.projectId,
    sourceId,
    versionNumber,
    parentVersionId: previous[0]?.id ?? null,
    kind: input.kind,
    title: input.filename,
    originalFilename: input.filename,
    mimeType: input.mimeType,
    byteSize: parsed.byteSize,
    sha256: parsed.sha256,
    parserName: parsed.parserName,
    parserVersion: parsed.parserVersion,
    importedAt: importedAt.toISOString(),
    importedByActorId: input.actorId,
    objectStorageKey,
    blockMap: parsed.blockMap,
    qualityWarnings: parsed.qualityWarnings,
    canonicalText: parsed.canonicalText,
  };

  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "source_ingested",
    entityType: "source_version",
    entityId: sourceVersionId,
  });

  return { sourceVersion, blocks: parsed.blocks };
}

export interface IngestSourceResult {
  sourceVersion: SourceDocumentVersion;
  proposedNodeCount: number;
  proposedEdgeCount: number;
}

/** Parses, persists, and extracts candidate requirements/relations from a source document. */
export async function ingestSourceForProject(
  db: Database,
  storage: ObjectStorage,
  provider: ModelProvider,
  input: PlainSourceInput,
): Promise<IngestSourceResult> {
  const { sourceVersion, blocks } = await ingestPlainSource(db, storage, input);

  const extraction = await provider.extractRequirements({
    projectId: input.projectId,
    sourceVersionId: sourceVersion.id,
    canonicalText: sourceVersion.canonicalText,
    blocks,
  });

  const refToNodeId = new Map<string, string>();
  let proposedNodeCount = 0;

  for (const candidate of extraction.nodes) {
    const quoteSha256 = sha256Hex(candidate.evidenceQuote);
    const locator = locateBlockForOffset(blocks, candidate.evidenceStart) ?? {
      blockId: "unknown",
      paragraph: 0,
    };
    const spanId = newId("span");
    const span = {
      id: spanId,
      projectId: input.projectId,
      sourceVersionId: sourceVersion.id,
      canonicalStart: candidate.evidenceStart,
      canonicalEnd: candidate.evidenceEnd,
      quote: candidate.evidenceQuote,
      quoteSha256,
      locator,
    };

    const verification = verifySpan(span, sourceVersion);
    if (!verification.ok) {
      // Never trust the model's offsets blindly - drop nodes whose span fails
      // independent re-verification rather than letting an unverifiable claim
      // enter the graph (AGENTS.md non-negotiable #1).
      continue;
    }

    await db.insert(evidenceSpans).values(span);

    const nodeId = newId("node");
    await db.insert(requirementNodes).values({
      id: nodeId,
      projectId: input.projectId,
      kind: candidate.kind,
      label: candidate.label,
      value: candidate.value,
      status: "proposed",
      evidenceIds: [spanId],
      source: "model",
      version: 1,
      supersedesNodeId: null,
      createdByActorId: input.actorId,
    });
    refToNodeId.set(candidate.ref, nodeId);
    proposedNodeCount += 1;
  }

  let proposedEdgeCount = 0;
  for (const candidateEdge of extraction.edges) {
    const fromId = refToNodeId.get(candidateEdge.fromRef);
    const toId = refToNodeId.get(candidateEdge.toRef);
    if (!fromId || !toId) continue; // dangling reference - drop rather than guess

    await db.insert(requirementEdges).values({
      id: newId("edge"),
      projectId: input.projectId,
      fromNodeId: fromId,
      relation: candidateEdge.relation,
      toNodeId: toId,
      status: "proposed",
      evidenceIds: [],
      version: 1,
      createdByActorId: input.actorId,
    });
    proposedEdgeCount += 1;
  }

  await recordAudit(db, {
    projectId: input.projectId,
    actorId: input.actorId,
    action: "extraction_completed",
    entityType: "source_version",
    entityId: sourceVersion.id,
    detail: { proposedNodeCount, proposedEdgeCount, isFixtureMode: extraction.isFixtureMode },
  });

  return { sourceVersion, proposedNodeCount, proposedEdgeCount };
}
