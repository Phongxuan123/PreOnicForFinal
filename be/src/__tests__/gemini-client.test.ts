import axios from 'axios';
import { z } from 'zod';
import { GeminiLlmClient } from '../services/ai/gemini.client';
import { getAiConfig } from '../config/ai.config';
import { getLlmClient } from '../services/ai/llm.factory';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  return { ...actual, __esModule: true, default: { ...actual, post: jest.fn(), isAxiosError: actual.isAxiosError } };
});
const post = axios.post as jest.Mock;

const schema = z.object({ ok: z.boolean() });
const reply = (text: string) => ({ data: { candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 7 } } });

describe('GeminiLlmClient', () => {
  const client = new GeminiLlmClient('KEY', 'gemini-test', 1000);

  it('parses JSON (even fenced) and sends the key in a header, not the URL', async () => {
    post.mockResolvedValue(reply('```json\n{"ok": true}\n```'));
    const res = await client.generateJson({ system: 's', user: 'u', schema });
    expect(res.data).toEqual({ ok: true });
    expect(res.inputTokens).toBe(5);
    const [url, , config] = post.mock.calls[0];
    expect(url).toContain('gemini-test:generateContent');
    expect(url).not.toContain('KEY');
    expect(config.headers['x-goog-api-key']).toBe('KEY');
  });

  it('retries once when the output does not match the schema', async () => {
    post.mockResolvedValueOnce(reply('{"ok": "nope"}')).mockResolvedValueOnce(reply('{"ok": false}'));
    const res = await client.generateJson({ system: 's', user: 'u', schema });
    expect(res.data).toEqual({ ok: false });
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('throws invalid_output after the second bad answer', async () => {
    post.mockResolvedValue(reply('không phải json'));
    await expect(client.generateJson({ system: 's', user: 'u', schema })).rejects.toMatchObject({ kind: 'invalid_output' });
    expect(post).toHaveBeenCalledTimes(2);
  });
});

describe('provider config', () => {
  const saved = { ...process.env };
  afterEach(() => { process.env = { ...saved }; });

  it('defaults to gemini and picks GEMINI_API_KEY', () => {
    delete process.env.LLM_PROVIDER; delete process.env.LLM_MODEL;
    process.env.GEMINI_API_KEY = 'g'; process.env.ANTHROPIC_API_KEY = 'a';
    const cfg = getAiConfig();
    expect(cfg.provider).toBe('gemini');
    expect(cfg.apiKey).toBe('g');
    expect(cfg.model).toMatch(/^gemini/);
  });

  it('returns no client when the key of the selected provider is missing', () => {
    process.env.LLM_PROVIDER = 'gemini'; delete process.env.GEMINI_API_KEY; process.env.ANTHROPIC_API_KEY = 'a';
    expect(getLlmClient()).toBeNull();
  });
});
