import { AnthropicModelProvider } from "./anthropic/provider.js";
import { FixtureModelProvider } from "./fixture/provider.js";
import type { ModelProvider } from "./types.js";

/**
 * Fixture mode is the default whenever ANTHROPIC_API_KEY is unset - this is
 * the only switch needed to activate the real provider (see AGENTS.md #8:
 * "activation of the real provider [must be] a configuration change, not a
 * rewrite").
 */
export function createModelProvider(env: NodeJS.ProcessEnv = process.env): ModelProvider {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    return new AnthropicModelProvider(
      env.ANTHROPIC_MODEL ? { apiKey, model: env.ANTHROPIC_MODEL } : { apiKey },
    );
  }
  return new FixtureModelProvider();
}
