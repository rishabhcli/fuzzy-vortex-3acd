import type {
  ArtifactKind,
  BaselineVersion,
  ClassificationResult,
  RequirementEdge,
  RequirementNode,
  ValidationFinding,
} from "@scopesignal/contracts";

export type {
  RequirementEdge,
  RequirementNode,
  ValidationFinding,
  BaselineVersion,
  ClassificationResult,
  ArtifactKind,
};

export interface EvidenceSpanSummary {
  id: string;
  sourceVersionId: string;
  quote: string;
  locator: { blockId: string; page?: number; paragraph?: number; messageHeader?: string };
}

export interface GraphResponse {
  nodes: RequirementNode[];
  edges: RequirementEdge[];
  findings: ValidationFinding[];
  blockersResolved: boolean;
  evidenceSpans: EvidenceSpanSummary[];
}

export interface SourceVersionRow {
  id: string;
  sourceId: string;
  versionNumber: number;
  kind: string;
  title: string;
  originalFilename: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  parserName: string;
  parserVersion: string;
  importedAt: string;
  qualityWarnings: { code: string; message: string; blockId?: string }[];
}

export interface IngestSourceResult {
  sourceVersion: SourceVersionRow & { canonicalText: string };
  proposedNodeCount: number;
  proposedEdgeCount: number;
}

export interface ChangeRequestRow {
  id: string;
  projectId: string;
  baselineId: string;
  requestText: string;
  requestSourceVersionId: string | null;
  submittedAt: string;
  submittedByActorId: string;
}

export interface ArtifactRow {
  id: string;
  classificationResultId: string;
  kind: ArtifactKind;
  summary: string;
  affectedDeliverableIds: string[];
  affectedDependencyIds: string[];
  proposedAcceptanceTests: string[];
  openDecisions: string[];
  rollbackNote: string | null;
  status: "draft" | "edited" | "approved" | "rejected";
  createdAt: string;
  editedText: string | null;
  approvedByActorId: string | null;
  approvedAt: string | null;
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

export interface ChangeRequestDetail {
  changeRequest: ChangeRequestRow;
  classification: ClassificationResult | null;
  artifact: ArtifactRow | null;
}

export interface AuditEventRow {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  detail: unknown;
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
}
