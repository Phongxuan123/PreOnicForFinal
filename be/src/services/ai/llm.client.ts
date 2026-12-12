import { ZodType } from 'zod';

export interface GenerateJsonParams<T> {
  system: string;
  user: string;
  schema: ZodType<T>;
  maxTokens?: number;
}

export interface GenerateJsonResult<T> {
  data: T;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
}

/** Interface mỏng để đổi provider sau này chỉ cần thêm một implementation. */
export interface LlmClient {
  generateJson<T>(params: GenerateJsonParams<T>): Promise<GenerateJsonResult<T>>;
}

export class LlmError extends Error {
  constructor(message: string, public readonly kind: 'unavailable' | 'timeout' | 'invalid_output' | 'provider') {
    super(message);
    this.name = 'LlmError';
  }
}
