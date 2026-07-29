import { PDFParse } from "pdf-parse";
import type { QualityWarning } from "@scopesignal/contracts";
import { CanonicalTextBuilder, splitParagraphs } from "./canonical-text-builder.js";
import type { ParsedSource } from "./parse-text.js";

export const PDF_PARSER_NAME = "pdf-parse";
export const PDF_PARSER_VERSION = "2.4.5";

const MIN_EXPECTED_CHARS_PER_PAGE = 20;

/** PDF SOW/contract: retains page order, flags empty/likely-scanned pages. */
export async function parsePdfSource(buffer: Buffer): Promise<ParsedSource> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const builder = new CanonicalTextBuilder();
    const qualityWarnings: QualityWarning[] = [];

    for (const page of result.pages) {
      const pageText = page.text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
      if (pageText.trim().length === 0) {
        qualityWarnings.push({
          code: "empty_page",
          blockId: `page-${page.num}`,
          message: `Page ${page.num} produced no extractable text; likely a scanned/image page requiring OCR review.`,
        });
        continue;
      }
      if (pageText.trim().length < MIN_EXPECTED_CHARS_PER_PAGE) {
        qualityWarnings.push({
          code: "ocr_suspected",
          blockId: `page-${page.num}`,
          message: `Page ${page.num} extracted unusually little text; verify it is not a scanned image.`,
        });
      }

      const paragraphs = splitParagraphs(pageText);
      for (const paragraph of paragraphs) {
        builder.addBlock(paragraph, { page: page.num });
      }
    }

    return {
      canonicalText: builder.canonicalText,
      blocks: builder.parsedBlocks,
      qualityWarnings,
      parserName: PDF_PARSER_NAME,
      parserVersion: PDF_PARSER_VERSION,
    };
  } finally {
    await parser.destroy();
  }
}
