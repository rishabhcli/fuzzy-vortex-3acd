import type { QualityWarning } from "@scopesignal/contracts";
import {
  CanonicalTextBuilder,
  splitParagraphs,
  type ParsedBlock,
} from "./canonical-text-builder.js";

export interface ParsedSource {
  canonicalText: string;
  blocks: ParsedBlock[];
  qualityWarnings: QualityWarning[];
  parserName: string;
  parserVersion: string;
}

export const TEXT_PARSER_NAME = "scopesignal-text-parser";
export const TEXT_PARSER_VERSION = "1.0.0";

/** Plain-text / markdown SOW or note: split on blank-line paragraph boundaries. */
export function parsePlainTextSource(rawText: string): ParsedSource {
  const builder = new CanonicalTextBuilder();
  const paragraphs = splitParagraphs(rawText);
  const qualityWarnings: QualityWarning[] = [];

  if (paragraphs.length === 0) {
    qualityWarnings.push({
      code: "empty_page",
      message: "Document produced no extractable paragraphs.",
    });
  }

  for (const paragraph of paragraphs) {
    builder.addBlock(paragraph);
  }

  return {
    canonicalText: builder.canonicalText,
    blocks: builder.parsedBlocks,
    qualityWarnings,
    parserName: TEXT_PARSER_NAME,
    parserVersion: TEXT_PARSER_VERSION,
  };
}

const HEADER_LINE = /^(From|To|Cc|Bcc|Subject|Date|Sent)\s*:\s*.+$/i;

/**
 * Email-like source: contiguous leading header lines (From/To/Subject/Date)
 * become one block per header field with `messageHeader` set; the remaining
 * text is paragraph-split as the message body.
 */
export function parseEmailSource(rawText: string): ParsedSource {
  const builder = new CanonicalTextBuilder();
  const qualityWarnings: QualityWarning[] = [];
  const lines = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

  let i = 0;
  while (i < lines.length && HEADER_LINE.test(lines[i] ?? "")) {
    const line = (lines[i] ?? "").trim();
    const field = line.split(":")[0]?.trim().toLowerCase() ?? "header";
    builder.addBlock(line, { messageHeader: field });
    i += 1;
  }

  const bodyText = lines.slice(i).join("\n");
  const paragraphs = splitParagraphs(bodyText);
  if (paragraphs.length === 0) {
    qualityWarnings.push({
      code: "empty_page",
      message: "Email body produced no extractable paragraphs.",
    });
  }
  for (const paragraph of paragraphs) {
    builder.addBlock(paragraph, { messageHeader: "body" });
  }

  return {
    canonicalText: builder.canonicalText,
    blocks: builder.parsedBlocks,
    qualityWarnings,
    parserName: TEXT_PARSER_NAME,
    parserVersion: TEXT_PARSER_VERSION,
  };
}
