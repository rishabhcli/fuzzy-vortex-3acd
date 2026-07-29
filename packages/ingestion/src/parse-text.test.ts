import { describe, expect, it } from "vitest";
import { parseEmailSource, parsePlainTextSource } from "./parse-text.js";

describe("parsePlainTextSource", () => {
  it("splits paragraphs and keeps canonicalText offsets exactly aligned with each block", () => {
    const raw =
      "Deliverable: Password login.\n\nAcceptance criteria: User can log in.\n\n\nOwner: Jane Doe.";
    const result = parsePlainTextSource(raw);

    expect(result.blocks).toHaveLength(3);
    for (const block of result.blocks) {
      const slice = result.canonicalText.slice(block.startOffset, block.endOffset);
      expect(slice.length).toBeGreaterThan(0);
      expect(slice).not.toMatch(/^\s|\s$/);
    }
    expect(
      result.canonicalText.slice(result.blocks[0]!.startOffset, result.blocks[0]!.endOffset),
    ).toBe("Deliverable: Password login.");
    expect(result.qualityWarnings).toHaveLength(0);
  });

  it("warns on a document with no extractable paragraphs", () => {
    const result = parsePlainTextSource("   \n\n   ");
    expect(result.qualityWarnings.some((w) => w.code === "empty_page")).toBe(true);
    expect(result.blocks).toHaveLength(0);
  });
});

describe("parseEmailSource", () => {
  it("separates header lines from the body and tags them distinctly", () => {
    const raw = [
      "From: alice@agency.example",
      "To: bob@client.example",
      "Subject: Enterprise SSO before launch",
      "",
      "Hi Bob, we'd like to add enterprise SSO before the launch date.",
    ].join("\n");

    const result = parseEmailSource(raw);
    const headerBlocks = result.blocks.filter((b) => b.messageHeader && b.messageHeader !== "body");
    const bodyBlocks = result.blocks.filter((b) => b.messageHeader === "body");

    expect(headerBlocks).toHaveLength(3);
    expect(headerBlocks[0]!.messageHeader).toBe("from");
    expect(bodyBlocks).toHaveLength(1);
    expect(result.canonicalText).toContain("enterprise SSO before the launch date");
  });
});
