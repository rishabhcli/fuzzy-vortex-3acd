import type { ClassificationLabel } from "@scopesignal/contracts";
import type { GraphNodeSummary } from "@scopesignal/models";
import { tokenize } from "../tokenize.js";

export interface KeywordBaselineResult {
  label: ClassificationLabel;
  bestNodeId: string | null;
  bestScore: number;
}

const K1 = 1.5;
const B = 0.75;
const HIGH_THRESHOLD = 1.5;
const LOW_THRESHOLD = 0.4;

function bm25Scores(
  query: string[],
  documents: { id: string; tokens: string[] }[],
): Map<string, number> {
  const n = documents.length;
  const avgLen = documents.reduce((sum, d) => sum + d.tokens.length, 0) / Math.max(1, n);
  const docFreq = new Map<string, number>();
  for (const term of new Set(query)) {
    docFreq.set(term, documents.filter((d) => d.tokens.includes(term)).length);
  }

  const scores = new Map<string, number>();
  for (const doc of documents) {
    let score = 0;
    for (const term of query) {
      const df = docFreq.get(term) ?? 0;
      const idf = Math.log((n - df + 0.5) / (df + 0.5) + 1);
      const freq = doc.tokens.filter((t) => t === term).length;
      score += idf * ((freq * (K1 + 1)) / (freq + K1 * (1 - B + (B * doc.tokens.length) / avgLen)));
    }
    scores.set(doc.id, score);
  }
  return scores;
}

/**
 * Frozen evaluation baseline #1 per PLAN.md #12: closest-clause BM25
 * matching against approved node text, with no evidence verification and
 * no true abstention state (only a low-confidence "ambiguous" band).
 */
export function classifyWithKeywordBaseline(
  requestText: string,
  approvedNodes: GraphNodeSummary[],
): KeywordBaselineResult {
  const documents = approvedNodes.map((n) => ({
    id: n.id,
    tokens: tokenize(`${n.label} ${n.evidenceQuotes.join(" ")}`),
  }));
  const query = tokenize(requestText);

  if (documents.length === 0 || query.length === 0) {
    return { label: "ambiguous", bestNodeId: null, bestScore: 0 };
  }

  const scores = bm25Scores(query, documents);
  let bestNodeId: string | null = null;
  let bestScore = -Infinity;
  for (const [id, score] of scores) {
    if (score > bestScore) {
      bestScore = score;
      bestNodeId = id;
    }
  }

  const bestNode = approvedNodes.find((n) => n.id === bestNodeId);
  let label: ClassificationLabel;
  if (bestNode?.kind === "exclusion" && bestScore >= LOW_THRESHOLD) {
    label = "out_of_baseline";
  } else if (bestScore >= HIGH_THRESHOLD) {
    label = "included";
  } else if (bestScore >= LOW_THRESHOLD) {
    label = "ambiguous";
  } else {
    label = "out_of_baseline";
  }

  return { label, bestNodeId, bestScore };
}
