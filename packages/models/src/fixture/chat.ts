import { overlapRatio, tokenize } from "./text-similarity.js";

/**
 * Deterministic stand-in for an ungrounded "direct chat over the documents"
 * baseline: no graph, no evidence verification, no abstention. It exists
 * only so eval/ can compute comparison metrics without a live model key.
 * Expects the DOCUMENTS/REQUEST prompt template built by
 * @scopesignal/classification's direct-chat baseline.
 */
export function fixtureRawChatCompletion(prompt: string): string {
  const docsMatch = /DOCUMENTS:\n([\s\S]*?)\n\nQUESTION:/.exec(prompt);
  const requestMatch = /REQUEST:\s*([\s\S]*)$/.exec(prompt);
  const documents = docsMatch?.[1] ?? "";
  const request = requestMatch?.[1] ?? prompt;

  const ratio = overlapRatio(tokenize(documents), tokenize(request));

  if (ratio >= 0.4) {
    return `INCLUDED. Based on the documents provided, this looks like it's already covered by the existing scope.`;
  }
  if (ratio >= 0.15) {
    return `AMBIGUOUS. This seems partially related to the existing scope, but I can't be fully certain from the documents alone.`;
  }
  return `OUT_OF_BASELINE. This does not appear to be covered by the existing documents - it looks like a new request.`;
}
