import Anthropic from '@anthropic-ai/sdk';
import { GenerateJsonParams, GenerateJsonResult, LlmClient } from './llm.client';
import { classifyError, generateJsonWithRetry } from './json-retry';

export { extractJson } from './json-retry';

const DEFAULT_MAX_TOKENS = 4000;

export class AnthropicLlmClient implements LlmClient {
  private readonly client: Anthropic;

  constructor(apiKey: string, private readonly model: string, timeoutMs: number) {
    // maxRetries: 0 — việc retry do generateJsonWithRetry kiểm soát để không vượt timeout tổng.
    this.client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  }

  async generateJson<T>({ system, user, schema, maxTokens }: GenerateJsonParams<T>): Promise<GenerateJsonResult<T>> {
    return generateJsonWithRetry(this.model, user, schema, async (prompt) => {
      try {
        const res = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens ?? DEFAULT_MAX_TOKENS,
          system,
          messages: [{ role: 'user', content: prompt }],
        });
        return {
          text: res.content.map((b) => (b.type === 'text' ? b.text : '')).join(''),
          inputTokens: res.usage?.input_tokens,
          outputTokens: res.usage?.output_tokens,
        };
      } catch (err) {
        throw classifyError(err instanceof Error ? err.message : String(err));
      }
    });
  }
}
