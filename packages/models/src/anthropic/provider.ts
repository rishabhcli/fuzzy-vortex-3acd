import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type {
  ArtifactProposal,
  ClassificationProposal,
  ExtractionProposal,
  GraphNodeSummary,
  ModelProvider,
  TextBlock,
} from "../types.js";
import { MODEL_PROMPT_VERSION } from "../types.js";
import {
  ArtifactOutputSchema,
  ClassificationOutputSchema,
  ExtractionOutputSchema,
} from "./schemas.js";
import {
  CLASSIFICATION_SYSTEM_PROMPT,
  DRAFT_SYSTEM_PROMPT,
  EXTRACTION_SYSTEM_PROMPT,
} from "./prompts.js";

export interface AnthropicProviderConfig {
  apiKey: string;
  model?: string;
}

/**
 * A span is only trusted if its quote appears exactly once in the source -
 * ambiguous or missing quotes are dropped rather than guessed at, per
 * PLAN.md #6 ("resolve spans deterministically; reject nonexistent/
 * ambiguous quotes").
 */
function findUniqueQuoteOffsets(
  canonicalText: string,
  quote: string,
): { start: number; end: number } | null {
  if (quote.length === 0) return null;
  const first = canonicalText.indexOf(quote);
  if (first === -1) return null;
  const second = canonicalText.indexOf(quote, first + 1);
  if (second !== -1) return null;
  return { start: first, end: first + quote.length };
}

/** Real Anthropic-backed adapter. Activated by setting ANTHROPIC_API_KEY - see createModelProvider. */
export class AnthropicModelProvider implements ModelProvider {
  readonly isFixtureMode = false;
  readonly modelVersion: string;
  private readonly client: Anthropic;

  constructor(config: AnthropicProviderConfig) {
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.modelVersion =
      config.model && config.model.trim().length > 0 ? config.model : "claude-sonnet-5";
  }

  async extractRequirements(input: {
    projectId: string;
    sourceVersionId: string;
    canonicalText: string;
    blocks: TextBlock[];
  }): Promise<ExtractionProposal> {
    const response = await this.client.messages.parse({
      model: this.modelVersion,
      max_tokens: 8000,
      system: EXTRACTION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: input.canonicalText }],
      output_config: { format: zodOutputFormat(ExtractionOutputSchema) },
    });

    const parsed = response.parsed_output;
    if (!parsed) {
      throw new Error("Anthropic extraction response failed schema validation");
    }

    const nodes = parsed.nodes.flatMap((n) => {
      const offsets = findUniqueQuoteOffsets(input.canonicalText, n.evidenceQuote);
      if (!offsets) return [];
      return [
        {
          ref: n.ref,
          kind: n.kind,
          label: n.label,
          value: { raw: n.label },
          evidenceQuote: n.evidenceQuote,
          evidenceStart: offsets.start,
          evidenceEnd: offsets.end,
        },
      ];
    });

    return {
      nodes,
      edges: parsed.edges,
      modelVersion: this.modelVersion,
      promptVersion: MODEL_PROMPT_VERSION,
      isFixtureMode: false,
    };
  }

  async classifyChange(input: {
    requestText: string;
    approvedNodes: GraphNodeSummary[];
  }): Promise<ClassificationProposal> {
    const context = input.approvedNodes
      .map((n) => `[${n.kind}] ${n.label} (evidence: ${n.evidenceQuotes.join(" | ")})`)
      .join("\n");

    const response = await this.client.messages.parse({
      model: this.modelVersion,
      max_tokens: 4000,
      system: CLASSIFICATION_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `APPROVED BASELINE NODES:\n${context}\n\nCHANGE REQUEST:\n${input.requestText}`,
        },
      ],
      output_config: { format: zodOutputFormat(ClassificationOutputSchema) },
    });

    const parsed = response.parsed_output;
    if (!parsed) {
      throw new Error("Anthropic classification response failed schema validation");
    }

    return {
      ...parsed,
      modelVersion: this.modelVersion,
      promptVersion: MODEL_PROMPT_VERSION,
      isFixtureMode: false,
    };
  }

  async draftArtifact(input: {
    requestText: string;
    label: "included" | "ambiguous" | "out_of_baseline";
    affectedNodes: GraphNodeSummary[];
  }): Promise<ArtifactProposal> {
    const response = await this.client.messages.parse({
      model: this.modelVersion,
      max_tokens: 2000,
      system: DRAFT_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Classification: ${input.label}\nRequest: ${input.requestText}\nAffected nodes: ${
            input.affectedNodes.map((n) => n.label).join(", ") || "none"
          }`,
        },
      ],
      output_config: { format: zodOutputFormat(ArtifactOutputSchema) },
    });

    const parsed = response.parsed_output;
    if (!parsed) {
      throw new Error("Anthropic artifact drafting response failed schema validation");
    }

    return {
      ...parsed,
      modelVersion: this.modelVersion,
      promptVersion: MODEL_PROMPT_VERSION,
      isFixtureMode: false,
    };
  }

  async rawChatCompletion(prompt: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.modelVersion,
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    });
    const textBlock = response.content.find((b) => b.type === "text");
    return textBlock && textBlock.type === "text" ? textBlock.text : "";
  }
}
