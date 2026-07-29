import { z } from "zod";

export const NodeKind = z.enum([
  "deliverable",
  "acceptance_test",
  "owner",
  "dependency",
  "assumption",
  "exclusion",
  "definition",
  "date",
  "constraint",
]);
export type NodeKind = z.infer<typeof NodeKind>;

export const NodeStatus = z.enum(["proposed", "approved", "rejected", "superseded"]);
export type NodeStatus = z.infer<typeof NodeStatus>;

export const EdgeRelation = z.enum([
  "has_test",
  "owned_by",
  "depends_on",
  "assumes",
  "excluded_by",
  "defines",
  "constrained_by",
]);
export type EdgeRelation = z.infer<typeof EdgeRelation>;

export const ProvenanceSource = z.enum(["model", "human", "import"]);
export type ProvenanceSource = z.infer<typeof ProvenanceSource>;

export const RequirementNode = z.object({
  id: z.string(),
  projectId: z.string(),
  kind: NodeKind,
  label: z.string().min(1),
  value: z.unknown(),
  status: NodeStatus,
  evidenceIds: z.array(z.string()),
  source: ProvenanceSource,
  version: z.number().int().positive(),
  supersedesNodeId: z.string().nullable().optional(),
  createdAt: z.string().datetime(),
  createdByActorId: z.string(),
});
export type RequirementNode = z.infer<typeof RequirementNode>;

export const RequirementEdge = z.object({
  id: z.string(),
  projectId: z.string(),
  from: z.string(),
  relation: EdgeRelation,
  to: z.string(),
  status: NodeStatus,
  evidenceIds: z.array(z.string()),
  version: z.number().int().positive(),
  createdAt: z.string().datetime(),
  createdByActorId: z.string(),
});
export type RequirementEdge = z.infer<typeof RequirementEdge>;

export const FindingSeverity = z.enum(["blocker", "warning", "info"]);
export type FindingSeverity = z.infer<typeof FindingSeverity>;

export const ValidationFinding = z.object({
  id: z.string(),
  ruleId: z.string(),
  severity: FindingSeverity,
  message: z.string(),
  nodeIds: z.array(z.string()),
  edgeIds: z.array(z.string()),
  evidenceIds: z.array(z.string()),
  acknowledged: z.boolean(),
  acknowledgedByActorId: z.string().nullable(),
});
export type ValidationFinding = z.infer<typeof ValidationFinding>;
