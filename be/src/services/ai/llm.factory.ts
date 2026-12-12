import { getAiConfig } from '../../config/ai.config';
import { AnthropicLlmClient } from './anthropic.client';
import { LlmClient } from './llm.client';

/** Trả về client, hoặc null nếu chưa cấu hình (thiếu key / provider lạ) → caller dùng fallback. */
export function getLlmClient(): LlmClient | null {
  const cfg = getAiConfig();
  if (cfg.provider === 'anthropic' && cfg.apiKey) {
    return new AnthropicLlmClient(cfg.apiKey, cfg.model, cfg.timeoutMs);
  }
  return null;
}
