import { getAiConfig } from '../../config/ai.config';
import { AnthropicLlmClient } from './anthropic.client';
import { GeminiLlmClient } from './gemini.client';
import { LlmClient } from './llm.client';

/** Trả về client, hoặc null nếu chưa cấu hình (thiếu key / provider lạ) → caller dùng fallback. */
export function getLlmClient(): LlmClient | null {
  const cfg = getAiConfig();
  if (!cfg.apiKey) return null;
  if (cfg.provider === 'gemini') return new GeminiLlmClient(cfg.apiKey, cfg.model, cfg.timeoutMs);
  if (cfg.provider === 'anthropic') return new AnthropicLlmClient(cfg.apiKey, cfg.model, cfg.timeoutMs);
  return null;
}
