import type { EvidenceSpan, SourceDocumentVersion } from "@scopesignal/contracts";
import { sha256Hex } from "./hash.js";

export type SpanVerificationFailure =
  | { code: "wrong_project"; message: string }
  | { code: "wrong_source_version"; message: string }
  | { code: "out_of_range"; message: string }
  | { code: "quote_mismatch"; message: string }
  | { code: "quote_hash_mismatch"; message: string };

export type SpanVerificationResult = { ok: true } | { ok: false; failure: SpanVerificationFailure };

/**
 * Re-derives the quote from the source version's canonical text at the
 * span's offsets and checks it byte-for-byte against the stored quote and
 * its hash. This is the boundary invariant that makes "every approved fact
 * needs a valid source span" enforceable rather than aspirational: a span
 * that fails this check must never be attached to an approved node/edge.
 */
export function verifySpan(
  span: EvidenceSpan,
  sourceVersion: SourceDocumentVersion,
): SpanVerificationResult {
  if (span.projectId !== sourceVersion.projectId) {
    return {
      ok: false,
      failure: {
        code: "wrong_project",
        message: `Span ${span.id} project ${span.projectId} does not match source version project ${sourceVersion.projectId}`,
      },
    };
  }

  if (span.sourceVersionId !== sourceVersion.id) {
    return {
      ok: false,
      failure: {
        code: "wrong_source_version",
        message: `Span ${span.id} references source version ${span.sourceVersionId}, not ${sourceVersion.id}`,
      },
    };
  }

  const { canonicalText } = sourceVersion;
  if (
    span.canonicalStart < 0 ||
    span.canonicalEnd > canonicalText.length ||
    span.canonicalStart >= span.canonicalEnd
  ) {
    return {
      ok: false,
      failure: {
        code: "out_of_range",
        message: `Span ${span.id} offsets [${span.canonicalStart}, ${span.canonicalEnd}) are out of range for source version ${sourceVersion.id} (length ${canonicalText.length})`,
      },
    };
  }

  const derivedQuote = canonicalText.slice(span.canonicalStart, span.canonicalEnd);
  if (derivedQuote !== span.quote) {
    return {
      ok: false,
      failure: {
        code: "quote_mismatch",
        message: `Span ${span.id} stored quote does not match text at its offsets in source version ${sourceVersion.id}`,
      },
    };
  }

  if (sha256Hex(span.quote) !== span.quoteSha256) {
    return {
      ok: false,
      failure: {
        code: "quote_hash_mismatch",
        message: `Span ${span.id} quote hash does not match its own quote text`,
      },
    };
  }

  return { ok: true };
}

/** Convenience for building a well-formed span from known offsets. */
export function buildEvidenceSpan(input: {
  id: string;
  projectId: string;
  sourceVersion: SourceDocumentVersion;
  canonicalStart: number;
  canonicalEnd: number;
  locator: EvidenceSpan["locator"];
}): EvidenceSpan {
  const quote = input.sourceVersion.canonicalText.slice(input.canonicalStart, input.canonicalEnd);
  return {
    id: input.id,
    projectId: input.projectId,
    sourceVersionId: input.sourceVersion.id,
    canonicalStart: input.canonicalStart,
    canonicalEnd: input.canonicalEnd,
    quote,
    quoteSha256: sha256Hex(quote),
    locator: input.locator,
  };
}
