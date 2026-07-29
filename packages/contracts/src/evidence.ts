import { z } from "zod";
import { BlockLocator } from "./source.js";

/**
 * An EvidenceSpan is only valid if canonicalStart/End resolve to `quote`
 * inside the referenced source version's canonicalText (see
 * @scopesignal/evidence verifySpan). Contracts alone cannot guarantee this;
 * it is a boundary invariant enforced at write time.
 */
export const EvidenceSpan = z.object({
  id: z.string(),
  projectId: z.string(),
  sourceVersionId: z.string(),
  canonicalStart: z.number().int().nonnegative(),
  canonicalEnd: z.number().int().positive(),
  quote: z.string().min(1),
  quoteSha256: z.string().regex(/^[a-f0-9]{64}$/),
  locator: BlockLocator,
});
export type EvidenceSpan = z.infer<typeof EvidenceSpan>;
