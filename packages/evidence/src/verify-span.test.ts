import { describe, expect, it } from "vitest";
import type { SourceDocumentVersion } from "@scopesignal/contracts";
import { buildEvidenceSpan, sha256Hex, verifySpan } from "./index.js";

function makeSourceVersion(canonicalText: string): SourceDocumentVersion {
  return {
    id: "sv_1",
    projectId: "proj_1",
    sourceId: "src_1",
    versionNumber: 1,
    parentVersionId: null,
    kind: "sow",
    title: "Test SOW",
    originalFilename: "sow.txt",
    mimeType: "text/plain",
    byteSize: canonicalText.length,
    sha256: sha256Hex(canonicalText),
    parserName: "test",
    parserVersion: "1.0.0",
    importedAt: "2026-07-20T00:00:00.000Z",
    importedByActorId: "actor_1",
    objectStorageKey: "object/key",
    blockMap: [{ blockId: "p1", paragraph: 1 }],
    qualityWarnings: [],
    canonicalText,
  };
}

describe("verifySpan", () => {
  const text = "Deliverable: Password-based login.\n\nExcludes: third-party SSO.";
  const sourceVersion = makeSourceVersion(text);

  it("accepts a span whose offsets match the exact quote", () => {
    const span = buildEvidenceSpan({
      id: "span_1",
      projectId: "proj_1",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: "Deliverable: Password-based login.".length,
      locator: { blockId: "p1", paragraph: 1 },
    });

    expect(verifySpan(span, sourceVersion)).toEqual({ ok: true });
  });

  it("rejects a span whose stored quote no longer matches the offsets", () => {
    const span = buildEvidenceSpan({
      id: "span_2",
      projectId: "proj_1",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: 12,
      locator: { blockId: "p1", paragraph: 1 },
    });
    const tampered = { ...span, quote: "something else entirely" };

    const result = verifySpan(tampered, sourceVersion);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe("quote_mismatch");
  });

  it("rejects out-of-range offsets", () => {
    const span = buildEvidenceSpan({
      id: "span_3",
      projectId: "proj_1",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: 5,
      locator: { blockId: "p1", paragraph: 1 },
    });
    const outOfRange = { ...span, canonicalEnd: text.length + 100 };

    const result = verifySpan(outOfRange, sourceVersion);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe("out_of_range");
  });

  it("rejects a span whose quote hash has been tampered with", () => {
    const span = buildEvidenceSpan({
      id: "span_4",
      projectId: "proj_1",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: 12,
      locator: { blockId: "p1", paragraph: 1 },
    });
    const tamperedHash = { ...span, quoteSha256: sha256Hex("not the quote") };

    const result = verifySpan(tamperedHash, sourceVersion);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe("quote_hash_mismatch");
  });

  it("rejects a span referencing the wrong source version", () => {
    const span = buildEvidenceSpan({
      id: "span_5",
      projectId: "proj_1",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: 12,
      locator: { blockId: "p1", paragraph: 1 },
    });
    const otherVersion = { ...sourceVersion, id: "sv_2" };

    const result = verifySpan(span, otherVersion);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe("wrong_source_version");
  });

  it("rejects a span whose project does not match the source version's project", () => {
    const span = buildEvidenceSpan({
      id: "span_6",
      projectId: "proj_other",
      sourceVersion,
      canonicalStart: 0,
      canonicalEnd: 12,
      locator: { blockId: "p1", paragraph: 1 },
    });

    const result = verifySpan(span, sourceVersion);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe("wrong_project");
  });
});
