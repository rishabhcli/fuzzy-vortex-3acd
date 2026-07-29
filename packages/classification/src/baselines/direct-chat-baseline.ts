import type { ClassificationLabel } from "@scopesignal/contracts";
import type { ModelProvider } from "@scopesignal/models";

export interface DirectChatBaselineResult {
  label: ClassificationLabel;
  rawResponse: string;
}

function buildPrompt(sourcesText: string, requestText: string): string {
  return `DOCUMENTS:\n${sourcesText}\n\nQUESTION: Considering only the documents above, is the following request already included in scope, ambiguous, or a new out-of-scope request? Answer with one of: INCLUDED, AMBIGUOUS, OUT_OF_BASELINE, plus a one-sentence justification.\n\nREQUEST: ${requestText}`;
}

function parseLabel(response: string): ClassificationLabel {
  const upper = response.toUpperCase();
  if (upper.includes("OUT_OF_BASELINE") || upper.includes("OUT OF BASELINE"))
    return "out_of_baseline";
  if (upper.includes("AMBIGUOUS")) return "ambiguous";
  if (upper.includes("INCLUDED")) return "included";
  return "ambiguous";
}

/**
 * Frozen evaluation baseline #2 per PLAN.md #12: an unstructured LLM
 * response over the raw documents with no graph, no evidence verification,
 * and no abstention policy - the "document-chat" failure mode ScopeSignal
 * is built to outperform.
 */
export async function classifyWithDirectChatBaseline(
  provider: ModelProvider,
  sourcesText: string,
  requestText: string,
): Promise<DirectChatBaselineResult> {
  const rawResponse = await provider.rawChatCompletion(buildPrompt(sourcesText, requestText));
  return { label: parseLabel(rawResponse), rawResponse };
}
