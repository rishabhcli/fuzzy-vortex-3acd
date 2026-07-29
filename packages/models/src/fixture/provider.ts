import { FIXTURE_MODEL_VERSION } from "../types.js";
import type {
  ArtifactProposal,
  ClassificationProposal,
  ExtractionProposal,
  GraphNodeSummary,
  ModelProvider,
  TextBlock,
} from "../types.js";
import { extractCandidatesFromBlocks } from "./extract.js";
import { classifyFixture } from "./classify.js";
import { draftFixtureArtifact } from "./draft.js";
import { fixtureRawChatCompletion } from "./chat.js";

/** Deterministic local provider used whenever ANTHROPIC_API_KEY is unset. */
export class FixtureModelProvider implements ModelProvider {
  readonly isFixtureMode = true;
  readonly modelVersion = FIXTURE_MODEL_VERSION;

  async extractRequirements(input: {
    projectId: string;
    sourceVersionId: string;
    canonicalText: string;
    blocks: TextBlock[];
  }): Promise<ExtractionProposal> {
    return extractCandidatesFromBlocks(input.canonicalText, input.blocks);
  }

  async classifyChange(input: {
    requestText: string;
    approvedNodes: GraphNodeSummary[];
  }): Promise<ClassificationProposal> {
    return classifyFixture(input.requestText, input.approvedNodes);
  }

  async draftArtifact(input: {
    requestText: string;
    label: "included" | "ambiguous" | "out_of_baseline";
    affectedNodes: GraphNodeSummary[];
  }): Promise<ArtifactProposal> {
    return draftFixtureArtifact(input);
  }

  async rawChatCompletion(prompt: string): Promise<string> {
    return fixtureRawChatCompletion(prompt);
  }
}
