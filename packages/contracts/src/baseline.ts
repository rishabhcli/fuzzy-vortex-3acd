import { z } from "zod";
import { ValidationFinding } from "./graph.js";

export const BaselineDiffSummary = z.object({
  addedNodeIds: z.array(z.string()),
  changedNodeIds: z.array(z.string()),
  removedNodeIds: z.array(z.string()),
  addedEdgeIds: z.array(z.string()),
  changedEdgeIds: z.array(z.string()),
  removedEdgeIds: z.array(z.string()),
});
export type BaselineDiffSummary = z.infer<typeof BaselineDiffSummary>;

/**
 * Immutable once frozen. A new BaselineVersion is the only way to change
 * approved state; nothing here is ever updated in place after freeze.
 */
export const BaselineVersion = z.object({
  id: z.string(),
  projectId: z.string(),
  versionNumber: z.number().int().positive(),
  parentBaselineId: z.string().nullable(),
  approvedNodeVersionIds: z.array(z.string()),
  approvedEdgeVersionIds: z.array(z.string()),
  sourceVersionHashes: z.record(z.string(), z.string()),
  findings: z.array(ValidationFinding),
  acknowledgedWarningIds: z.array(z.string()),
  diffSummary: BaselineDiffSummary,
  frozenAt: z.string().datetime(),
  frozenByActorId: z.string(),
});
export type BaselineVersion = z.infer<typeof BaselineVersion>;
