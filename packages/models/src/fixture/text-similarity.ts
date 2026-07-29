const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "for",
  "to",
  "of",
  "in",
  "on",
  "with",
  "is",
  "are",
  "will",
  "should",
  "must",
  "that",
  "this",
  "be",
  "by",
  "as",
  "we",
  "need",
  "would",
  "like",
  "before",
  "from",
  "into",
  "your",
  "our",
  "their",
]);

/** Preserved separately so short domain acronyms (SSO, API, SLA, PII...) survive the length filter below. */
function extractAcronyms(text: string): string[] {
  return (text.match(/\b[A-Z]{2,6}\b/g) ?? []).map((w) => w.toLowerCase());
}

export function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return new Set([...words, ...extractAcronyms(text)]);
}

export function overlapRatio(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

export const VAGUE_TERM_PATTERN =
  /\b(reasonable|as needed|basic|standard|appropriate|enterprise-grade)\b/i;
