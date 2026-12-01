import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { vi } from 'vitest';
import { z } from 'zod';
import { getConfig } from '../common/config/env.config';
import { GeminiService } from './gemini.service';
import { parseModelJson, validationFeedback } from './model-json';

const generateContent = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({ models: { generateContent } })),
}));

const schema = z.object({ answer: z.number() });
const request = { label: 'unit', system: 'system', prompt: 'prompt', schema };

const loadService = async () => new GeminiService();

describe('model JSON helpers', () => {
  it('parses plain and fenced JSON and tolerates garbage', () => {
    expect(parseModelJson('{"a":1}')).toEqual({ a: 1 });
    expect(parseModelJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(parseModelJson('nope')).toBeUndefined();
  });

  it('describes validation issues for the retry prompt', () => {
    const result = schema.safeParse({ answer: 'x' });
    expect(result.success).toBe(false);
    if (!result.success) expect(validationFeedback(result.error)).toContain('- answer:');
  });
});

describe('GeminiService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    generateContent.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries invalid output with feedback and returns the valid result', async () => {
    generateContent
      .mockResolvedValueOnce({ text: '{"answer":"wrong"}' })
      .mockResolvedValueOnce({ text: '{"answer":42}' });
    const service = await loadService();
    const pending = service.generateJson(request);
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toEqual({ answer: 42 });
    expect(generateContent).toHaveBeenCalledTimes(2);
    expect(generateContent.mock.calls[1][0].contents).toContain(
      'Your previous reply was not valid',
    );
  });

  it('retries transient failures then gives up with a clear error', async () => {
    generateContent.mockRejectedValue(Object.assign(new Error('busy'), { status: 503 }));
    const service = await loadService();
    const pending = service.generateJson(request).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(await pending).toBeInstanceOf(BadGatewayException);
    expect(generateContent).toHaveBeenCalledTimes(3);
  });

  it('fails fast on rejected requests such as a bad key or model', async () => {
    generateContent.mockRejectedValue(Object.assign(new Error('bad key'), { status: 400 }));
    const service = await loadService();
    await expect(service.generateJson(request)).rejects.toBeInstanceOf(BadGatewayException);
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it('refuses to run without an API key', async () => {
    const config = getConfig();
    const original = config.GEMINI_API_KEY;
    config.GEMINI_API_KEY = undefined;
    const service = await loadService();
    await expect(service.generateJson(request)).rejects.toBeInstanceOf(ServiceUnavailableException);
    config.GEMINI_API_KEY = original;
    expect(generateContent).not.toHaveBeenCalled();
  });
});
