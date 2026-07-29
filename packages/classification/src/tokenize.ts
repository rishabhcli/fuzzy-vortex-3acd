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

export function tokenize(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return [...words, ...extractAcronyms(text)];
}
