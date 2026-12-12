import Anthropic from '@anthropic-ai/sdk';
import { GenerateJsonParams, GenerateJsonResult, LlmClient, LlmError } from './llm.client';

const DEFAULT_MAX_TOKENS = 4000;

// Lấy khối JSON đầu tiên trong câu trả lời (model đôi khi bọc ```json ... ```).
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('Không tìm thấy JSON trong câu trả lời');
  return JSON.parse(text.slice(start, end + 1));
}

export class AnthropicLlmClient implements LlmClient {
  private readonly client: Anthropic;

  constructor(apiKey: string, private readonly model: string, timeoutMs: number) {
    // maxRetries: 0 — việc retry do generateJson kiểm soát để không vượt timeout tổng.
    this.client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  }

  async generateJson<T>({ system, user, schema, maxTokens }: GenerateJsonParams<T>): Promise<GenerateJsonResult<T>> {
    let inputTokens = 0;
    let outputTokens = 0;
    let lastProblem = '';

    // Tối đa 2 lượt: lần đầu + 1 lần retry khi output sai schema.
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const prompt = attempt === 0
        ? user
        : `${user}\n\nLần trước bạn trả lời sai định dạng: ${lastProblem}\nHãy trả lời lại, CHỈ bằng một JSON hợp lệ đúng schema.`;

      let text: string;
      try {
        const res = await this.client.messages.create({
          model: this.model,
          max_tokens: maxTokens ?? DEFAULT_MAX_TOKENS,
          system,
          messages: [{ role: 'user', content: prompt }],
        });
        inputTokens += res.usage?.input_tokens ?? 0;
        outputTokens += res.usage?.output_tokens ?? 0;
        text = res.content
          .map((block) => (block.type === 'text' ? block.text : ''))
          .join('');
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const isTimeout = /timeout|timed out|abort/i.test(message);
        throw new LlmError(message, isTimeout ? 'timeout' : 'provider');
      }

      try {
        const parsed = schema.safeParse(extractJson(text));
        if (parsed.success) {
          return { data: parsed.data, model: this.model, inputTokens, outputTokens };
        }
        lastProblem = parsed.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ');
      } catch (err) {
        lastProblem = err instanceof Error ? err.message : 'JSON không hợp lệ';
      }
    }

    throw new LlmError(`AI trả về dữ liệu sai định dạng: ${lastProblem}`, 'invalid_output');
  }
}
