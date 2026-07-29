import { z } from "zod";

export const ClassificationLabel = z.enum(["included", "ambiguous", "out_of_baseline"]);
export type ClassificationLabel = z.infer<typeof ClassificationLabel>;

export const MaterialDimension = z.enum([
  "capability",
  "actor_or_user_group",
  "integration",
  "nonfunctional_threshold",
  "deadline",
  "acceptance_obligation",
]);
export type MaterialDimension = z.infer<typeof MaterialDimension>;

export const ClassificationReasonCode = z.enum([
  "entailed_by_approved_node",
  "conflicts_with_exclusion",
  "new_capability_not_in_baseline",
  "new_actor_group",
  "new_integration",
  "new_nonfunctional_threshold",
  "new_deadline",
  "undefined_term",
  "conflicting_evidence",
  "missing_evidence",
  "multiple_plausible_mappings",
]);
export type ClassificationReasonCode = z.infer<typeof ClassificationReasonCode>;

export const ChangeRequestInput = z.object({
  id: z.string(),
  projectId: z.string(),
  baselineId: z.string(),
  requestText: z.string().min(1),
  requestSourceVersionId: z.string().nullable().optional(),
  submittedAt: z.string().datetime(),
  submittedByActorId: z.string(),
});
export type ChangeRequestInput = z.infer<typeof ChangeRequestInput>;

/**
 * The model proposes matches/evidence; label is set by the deterministic
 * policy engine (@scopesignal/classification), never by the model directly.
 */
export const ClassificationResult = z.object({
  id: z.string(),
  changeRequestId: z.string(),
  baselineId: z.string(),
  label: ClassificationLabel,
  materialDimensions: z.array(MaterialDimension),
  affectedNodeIds: z.array(z.string()),
  citedEvidenceIds: z.array(z.string()),
  reasonCodes: z.array(ClassificationReasonCode),
  missingFacts: z.array(z.string()),
  topClarification: z.string().nullable(),
  modelVersion: z.string(),
  promptVersion: z.string(),
  schemaVersion: z.string(),
  rulesetVersion: z.string(),
  isFixtureMode: z.boolean(),
  createdAt: z.string().datetime(),
});
export type ClassificationResult = z.infer<typeof ClassificationResult>;

export const ArtifactKind = z.enum(["confirmation", "clarification", "change_request_draft"]);
export type ArtifactKind = z.infer<typeof ArtifactKind>;

export const ArtifactStatus = z.enum(["draft", "edited", "approved", "rejected"]);
export type ArtifactStatus = z.infer<typeof ArtifactStatus>;

/**
 * containsPriceOrLegalCommitment is structurally pinned to false: the
 * artifact drafter (@scopesignal/models) has no schema field for price,
 * legal conclusion, staffing, or delivery-date commitment, so there is
 * nothing for the model to fill in even if a document tries to solicit one.
 */
export const ArtifactDraft = z.object({
  id: z.string(),
  classificationResultId: z.string(),
  kind: ArtifactKind,
  summary: z.string(),
  affectedDeliverableIds: z.array(z.string()),
  affectedDependencyIds: z.array(z.string()),
  proposedAcceptanceTests: z.array(z.string()),
  openDecisions: z.array(z.string()),
  rollbackNote: z.string().nullable(),
  containsPriceOrLegalCommitment: z.literal(false),
  status: ArtifactStatus,
  createdAt: z.string().datetime(),
  editedText: z.string().nullable(),
  approvedByActorId: z.string().nullable(),
  approvedAt: z.string().datetime().nullable(),
});
export type ArtifactDraft = z.infer<typeof ArtifactDraft>;
