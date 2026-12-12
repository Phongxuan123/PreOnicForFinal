// Cấu hình AI đọc từ env mỗi lần gọi (không cache) để đổi .env + nodemon restart là có hiệu lực,
// và để test có thể set/unset biến môi trường.

export type LlmProvider = 'anthropic' | 'gemini';

export interface AiConfig {
  provider: string;
  apiKey?: string;
  model: string;
  timeoutMs: number;
  maxRequestsPerHour: number;
}

const DEFAULT_PROVIDER: LlmProvider = 'gemini';
// Model mặc định theo provider; đặt LLM_MODEL để ghi đè (tên model có thể đổi theo thời gian).
const DEFAULT_MODELS: Record<LlmProvider, string> = {
  anthropic: 'claude-sonnet-5-5',
  gemini: 'gemini-3.5-flash-lite',
};
const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_MAX_REQUESTS_PER_HOUR = 20;

export function getAiConfig(): AiConfig {
  const provider = (process.env.LLM_PROVIDER || DEFAULT_PROVIDER).toLowerCase();
  const timeout = Number(process.env.LLM_TIMEOUT_MS);
  const maxReq = Number(process.env.AI_MAX_REQUESTS_PER_HOUR);
  const apiKey =
    provider === 'gemini' ? process.env.GEMINI_API_KEY
    : provider === 'anthropic' ? process.env.ANTHROPIC_API_KEY
    : undefined;
  return {
    provider,
    apiKey: apiKey || undefined,
    model: process.env.LLM_MODEL || DEFAULT_MODELS[provider as LlmProvider] || '',
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
    maxRequestsPerHour: Number.isFinite(maxReq) && maxReq > 0 ? maxReq : DEFAULT_MAX_REQUESTS_PER_HOUR,
  };
}
