export interface ParsedBlock {
  blockId: string;
  paragraph: number;
  page?: number;
  messageHeader?: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Builds canonicalText and its block map together so offsets can never
 * drift out of sync with the separators inserted between blocks.
 */
export class CanonicalTextBuilder {
  private text = "";
  private blocks: ParsedBlock[] = [];
  private paragraphCounter = 0;

  addBlock(content: string, meta: { page?: number; messageHeader?: string } = {}): ParsedBlock {
    this.paragraphCounter += 1;
    const separator = this.text.length > 0 ? "\n\n" : "";
    this.text += separator;
    const startOffset = this.text.length;
    this.text += content;
    const endOffset = this.text.length;
    const block: ParsedBlock = {
      blockId: `p${this.paragraphCounter}`,
      paragraph: this.paragraphCounter,
      startOffset,
      endOffset,
      ...(meta.page !== undefined ? { page: meta.page } : {}),
      ...(meta.messageHeader !== undefined ? { messageHeader: meta.messageHeader } : {}),
    };
    this.blocks.push(block);
    return block;
  }

  get canonicalText(): string {
    return this.text;
  }

  get parsedBlocks(): ParsedBlock[] {
    return this.blocks;
  }
}

export function normalizeLineEndings(input: string): string {
  return input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function splitParagraphs(input: string): string[] {
  return normalizeLineEndings(input)
    .split(/\n\s*\n+/)
    .map((p) =>
      p
        .split("\n")
        .map((line) => line.replace(/[ \t]+$/g, ""))
        .join("\n")
        .trim(),
    )
    .filter((p) => p.length > 0);
}

export function locateOffset(blocks: ParsedBlock[], offset: number): ParsedBlock | undefined {
  return blocks.find((b) => offset >= b.startOffset && offset <= b.endOffset);
}
