import type { EdgeRelation, MaterialDimension, NodeKind } from "@scopesignal/contracts";

export const MODEL_PROMPT_VERSION = "2026.07.1";
export const FIXTURE_MODEL_VERSION = "fixture-deterministic-1.0.0";

export interface ExtractionCandidateNode {
  /**
   * A short reference unique within this single extraction response (e.g.
   * "n1", "n2"). Edges point to nodes by ref, never by label text - two
   * nodes can legitimately share identical label text (a deliverable name
   * that reappears in a "depends on" line), and resolving edges by label
   * would silently attach them to the wrong node in that case.
   */
  ref: string;
  kind: NodeKind;
  label: string;
  value: unknown;
  evidenceQuote: string;
  evidenceStart: number;
  evidenceEnd: number;
}

export interface ExtractionCandidateEdge {
  relation: EdgeRelation;
  fromRef: string;
  toRef: string;
}

export interface ExtractionProposal {
  nodes: ExtractionCandidateNode[];
  edges: ExtractionCandidateEdge[];
  modelVersion: string;
  promptVersion: string;
  isFixtureMode: boolean;
}

export interface DimensionAssessment {
  dimension: MaterialDimension;
  requestedValue: string;
  matchesApprovedNode: boolean;
  matchedNodeLabels: string[];
  conflictsWithExclusionLabel: string | null;
  citedQuotes: string[];
  confidence: number;
  isUndefinedTerm: boolean;
  reasoning: string;
}

export interface ClassificationProposal {
  dimensionAssessments: DimensionAssessment[];
  candidateClarificationQuestions: string[];
  candidateMissingFacts: string[];
  modelVersion: string;
  promptVersion: string;
  isFixtureMode: boolean;
}

export interface ArtifactProposal {
  summary: string;
  proposedAcceptanceTests: string[];
  openDecisions: string[];
  rollbackNote: string | null;
  modelVersion: string;
  promptVersion: string;
  isFixtureMode: boolean;
}

export interface GraphNodeSummary {
  id: string;
  kind: NodeKind;
  label: string;
  value: unknown;
  status: "proposed" | "approved" | "rejected" | "superseded";
  /** Parallel to evidenceIds - evidenceQuotes[i] is the quote text for evidenceIds[i]. */
  evidenceQuotes: string[];
  evidenceIds: string[];
}

export interface TextBlock {
  blockId: string;
  startOffset: number;
  endOffset: number;
}

export interface ModelProvider {
  readonly isFixtureMode: boolean;
  readonly modelVersion: string;

  extractRequirements(input: {
    projectId: string;
    sourceVersionId: string;
    canonicalText: string;
    blocks: TextBlock[];
  }): Promise<ExtractionProposal>;

  classifyChange(input: {
    requestText: string;
    approvedNodes: GraphNodeSummary[];
  }): Promise<ClassificationProposal>;

  draftArtifact(input: {
    requestText: string;
    label: "included" | "ambiguous" | "out_of_baseline";
    affectedNodes: GraphNodeSummary[];
  }): Promise<ArtifactProposal>;

  /** Unstructured single-shot completion, used only by the direct-chat evaluation baseline. */
  rawChatCompletion(prompt: string): Promise<string>;
}
