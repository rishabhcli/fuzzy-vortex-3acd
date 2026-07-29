import type { BlockLocator, QualityWarning, SourceKind } from "@scopesignal/contracts";
import { sha256Hex } from "@scopesignal/evidence";
import type { ParsedBlock } from "./canonical-text-builder.js";
import { locateOffset } from "./canonical-text-builder.js";
import { parseEmailSource, parsePlainTextSource } from "./parse-text.js";
import { parsePdfSource } from "./parse-pdf.js";

export interface IngestInput {
  kind: SourceKind;
  filename: string;
  mimeType: string;
  buffer: Buffer;
}

export interface IngestResult {
  canonicalText: string;
  blocks: ParsedBlock[];
  blockMap: BlockLocator[];
  qualityWarnings: QualityWarning[];
  parserName: string;
  parserVersion: string;
  sha256: string;
  byteSize: number;
}

function toBlockLocator(block: ParsedBlock): BlockLocator {
  return {
    blockId: block.blockId,
    paragraph: block.paragraph,
    ...(block.page !== undefined ? { page: block.page } : {}),
    ...(block.messageHeader !== undefined ? { messageHeader: block.messageHeader } : {}),
  };
}

export async function ingestSource(input: IngestInput): Promise<IngestResult> {
  const sha256 = sha256Hex(input.buffer);
  const byteSize = input.buffer.byteLength;

  const parsed =
    input.mimeType === "application/pdf"
      ? await parsePdfSource(input.buffer)
      : input.kind === "email"
        ? parseEmailSource(input.buffer.toString("utf-8"))
        : parsePlainTextSource(input.buffer.toString("utf-8"));

  return {
    canonicalText: parsed.canonicalText,
    blocks: parsed.blocks,
    blockMap: parsed.blocks.map(toBlockLocator),
    qualityWarnings: parsed.qualityWarnings,
    parserName: parsed.parserName,
    parserVersion: parsed.parserVersion,
    sha256,
    byteSize,
  };
}

/** Resolve which block an evidence span offset falls in, for locator display/citation. */
export function locateBlockForOffset(blocks: ParsedBlock[], offset: number): BlockLocator | null {
  const block = locateOffset(blocks, offset);
  return block ? toBlockLocator(block) : null;
}
