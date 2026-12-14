import { ZodType } from 'zod';
import { GenerateJsonResult, LlmError } from './llm.client';

export interface RawCompletion {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
}

// Lấy khối JSON đầu tiên trong câu trả lời (model đôi khi bọc ```json ... ```).
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('Không tìm thấy JSON trong câu trả lời');
  return JSON.parse(text.slice(start, end + 1));
}

/**
 * Logic dùng chung cho mọi provider: gọi model, parse + validate bằng zod,
 * sai schema thì retry đúng 1 lần (kèm lý do lỗi). `complete` phải ném LlmError khi lỗi mạng/provider.
 */
export async function generateJsonWithRetry<T>(
  model: string,
  user: string,
  schema: ZodType<T>,
  complete: (prompt: string) => Promise<RawCompletion>
): Promise<GenerateJsonResult<T>> {
  let inputTokens = 0;
  let outputTokens = 0;
  let lastProblem = '';

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const prompt = attempt === 0
      ? user
      : `${user}\n\nLần trước bạn trả lời sai định dạng: ${lastProblem}\nHãy trả lời lại, CHỈ bằng một JSON hợp lệ đúng schema.`;

    const res = await complete(prompt);
    inputTokens += res.inputTokens ?? 0;
    outputTokens += res.outputTokens ?? 0;

    try {
      const parsed = schema.safeParse(extractJson(res.text));
      if (parsed.success) return { data: parsed.data, model, inputTokens, outputTokens };
      lastProblem = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    } catch (err) {
      lastProblem = err instanceof Error ? err.message : 'JSON không hợp lệ';
    }
  }
  throw new LlmError(`AI trả về dữ liệu sai định dạng: ${lastProblem}`, 'invalid_output');
}

export const classifyError = (message: string): LlmError =>
  new LlmError(message, /timeout|timed out|abort|ECONNABORTED/i.test(message) ? 'timeout' : 'provider');
