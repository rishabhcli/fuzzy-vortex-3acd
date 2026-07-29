import { z } from "zod";

export const ExtractionNodeSchema = z.object({
  ref: z.string(),
  kind: z.enum([
    "deliverable",
    "acceptance_test",
    "owner",
    "dependency",
    "assumption",
    "exclusion",
    "definition",
    "date",
    "constraint",
  ]),
  label: z.string(),
  evidenceQuote: z.string(),
});

export const ExtractionEdgeSchema = z.object({
  relation: z.enum([
    "has_test",
    "owned_by",
    "depends_on",
    "assumes",
    "excluded_by",
    "defines",
    "constrained_by",
  ]),
  fromRef: z.string(),
  toRef: z.string(),
});

export const ExtractionOutputSchema = z.object({
  nodes: z.array(ExtractionNodeSchema),
  edges: z.array(ExtractionEdgeSchema),
});

export const DimensionAssessmentSchema = z.object({
  dimension: z.enum([
    "capability",
    "actor_or_user_group",
    "integration",
    "nonfunctional_threshold",
    "deadline",
    "acceptance_obligation",
  ]),
  requestedValue: z.string(),
  matchesApprovedNode: z.boolean(),
  matchedNodeLabels: z.array(z.string()),
  conflictsWithExclusionLabel: z.string().nullable(),
  citedQuotes: z.array(z.string()),
  confidence: z.number(),
  isUndefinedTerm: z.boolean(),
  reasoning: z.string(),
});

export const ClassificationOutputSchema = z.object({
  dimensionAssessments: z.array(DimensionAssessmentSchema),
  candidateClarificationQuestions: z.array(z.string()),
  candidateMissingFacts: z.array(z.string()),
});

export const ArtifactOutputSchema = z.object({
  summary: z.string(),
  proposedAcceptanceTests: z.array(z.string()),
  openDecisions: z.array(z.string()),
  rollbackNote: z.string().nullable(),
});
