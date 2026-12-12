import axios from 'axios';
import { GenerateJsonParams, GenerateJsonResult, LlmClient } from './llm.client';
import { classifyError, generateJsonWithRetry } from './json-retry';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MAX_TOKENS = 4000;

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

/** Gọi Google Gemini qua REST (không cần SDK). Dùng được với gói miễn phí của Google AI Studio. */
export class GeminiLlmClient implements LlmClient {
  constructor(private readonly apiKey: string, private readonly model: string, private readonly timeoutMs: number) {}

  async generateJson<T>({ system, user, schema, maxTokens }: GenerateJsonParams<T>): Promise<GenerateJsonResult<T>> {
    return generateJsonWithRetry(this.model, user, schema, async (prompt) => {
      try {
        const res = await axios.post<GeminiResponse>(
          `${GEMINI_BASE_URL}/models/${encodeURIComponent(this.model)}:generateContent`,
          {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              maxOutputTokens: maxTokens ?? DEFAULT_MAX_TOKENS,
              temperature: 0.3,
            },
          },
          // Key đi qua header (không đưa vào URL để khỏi lọt vào log).
          { headers: { 'x-goog-api-key': this.apiKey }, timeout: this.timeoutMs }
        );
        const text = (res.data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
        return {
          text,
          inputTokens: res.data.usageMetadata?.promptTokenCount,
          outputTokens: res.data.usageMetadata?.candidatesTokenCount,
        };
      } catch (err) {
        // Không đưa nguyên err.message của axios vào log/lỗi nếu có thể chứa URL; chỉ lấy status.
        if (axios.isAxiosError(err)) {
          const status = err.response?.status;
          const apiMsg = (err.response?.data as { error?: { message?: string } } | undefined)?.error?.message;
          throw classifyError(status ? `Gemini HTTP ${status}${apiMsg ? `: ${apiMsg}` : ''}` : err.code === 'ECONNABORTED' ? 'timeout' : 'Gemini network error');
        }
        throw classifyError(err instanceof Error ? err.message : String(err));
      }
    });
  }
}
