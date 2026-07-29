import { z } from "zod";

export const SourceKind = z.enum([
  "sow",
  "email",
  "message",
  "meeting_note",
  "github_evidence",
  "other",
]);
export type SourceKind = z.infer<typeof SourceKind>;

export const BlockLocator = z.object({
  blockId: z.string(),
  page: z.number().int().nonnegative().optional(),
  paragraph: z.number().int().nonnegative().optional(),
  tableCell: z.string().optional(),
  messageHeader: z.string().optional(),
});
export type BlockLocator = z.infer<typeof BlockLocator>;

export const QualityWarning = z.object({
  code: z.enum([
    "ocr_suspected",
    "low_confidence_layout",
    "empty_page",
    "table_unmapped",
    "encoding_fallback",
  ]),
  blockId: z.string().optional(),
  message: z.string(),
});
export type QualityWarning = z.infer<typeof QualityWarning>;

/** Immutable source document version. Originals are never mutated in place. */
export const SourceDocumentVersion = z.object({
  id: z.string(),
  projectId: z.string(),
  sourceId: z.string(),
  versionNumber: z.number().int().positive(),
  parentVersionId: z.string().nullable(),
  kind: SourceKind,
  title: z.string().min(1),
  originalFilename: z.string().min(1),
  mimeType: z.string(),
  byteSize: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  parserName: z.string(),
  parserVersion: z.string(),
  importedAt: z.string().datetime(),
  importedByActorId: z.string(),
  objectStorageKey: z.string(),
  blockMap: z.array(BlockLocator),
  qualityWarnings: z.array(QualityWarning),
  canonicalText: z.string(),
});
export type SourceDocumentVersion = z.infer<typeof SourceDocumentVersion>;
