import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import { vi } from 'vitest';
import { z } from 'zod';
import { getConfig } from '../common/config/env.config';
import { trackLlmUsage } from './llm-usage.context';
import { LlmService, toProviderSchema } from './llm.service';
import { parseModelJson, validationFeedback } from './model-json';

const create = vi.fn();
const listModels = vi.fn();
const clientOptions = vi.fn();

// The boundary is the OpenAI-compatible HTTP client that talks to LiteLLM.
vi.mock('openai', () => ({
  default: vi.fn().mockImplementation((options: unknown) => {
    clientOptions(options);
    return { chat: { completions: { create } }, models: { list: listModels } };
  }),
}));

const schema = z.object({ answer: z.number() });
const request = { label: 'unit', system: 'system', prompt: 'prompt', schema };

const completion = (content: string | null, extra: Record<string, unknown> = {}) => ({
  model: 'gemini/gemini-3.8-flash',
  usage: { prompt_tokens: 12, completion_tokens: 3 },
  choices: [{ message: { role: 'assistant', content, ...extra } }],
});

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

  it('strips schema keywords providers reject from tool parameters', () => {
    expect(
      toProviderSchema({
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'object',
        properties: { url: { type: 'string', $comment: 'x' } },
      }),
    ).toEqual({ type: 'object', properties: { url: { type: 'string' } } });
  });
});

describe('LlmService (LiteLLM gateway client)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    create.mockReset();
    listModels.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls the gateway with the model alias, JSON mode and no SDK retries', async () => {
    create.mockResolvedValueOnce(completion('{"answer":1}'));
    await expect(new LlmService().generateJson(request)).resolves.toEqual({ answer: 1 });
    const [body] = create.mock.calls[0];
    expect(body.model).toBe(getConfig().LLM_MODEL);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[0]).toEqual({ role: 'system', content: 'system' });
    expect(clientOptions).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: getConfig().LLM_BASE_URL, maxRetries: 0 }),
    );
  });

  it('retries invalid output with feedback and returns the valid result', async () => {
    create
      .mockResolvedValueOnce(completion('{"answer":"wrong"}'))
      .mockResolvedValueOnce(completion('{"answer":42}'));
    const pending = new LlmService().generateJson(request);
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toEqual({ answer: 42 });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[1][0].messages[1].content).toContain(
      'Your previous reply was not valid',
    );
  });

  it('counts retried attempts for the surrounding job', async () => {
    create
      .mockResolvedValueOnce(completion('{"answer":"wrong"}'))
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { status: 503 }))
      .mockResolvedValueOnce(completion('{"answer":1}'));
    const service = new LlmService();
    const tracked = trackLlmUsage(() => service.generateJson(request));
    await vi.runAllTimersAsync();
    await expect(tracked.result).resolves.toEqual({ answer: 1 });
    expect(tracked.usage).toMatchObject({ calls: 2, retries: 2 });
  });

  it('records token usage for the surrounding job', async () => {
    create.mockResolvedValue(completion('{"answer":7}'));
    const service = new LlmService();
    const tracked = trackLlmUsage(async () => {
      await service.generateJson(request);
      await service.generateJson(request);
    });
    await tracked.result;
    expect(tracked.usage).toMatchObject({
      calls: 2,
      retries: 0,
      promptTokens: 24,
      completionTokens: 6,
      model: 'gemini/gemini-3.8-flash',
    });
  });

  it('retries transient failures and connection errors, then gives up clearly', async () => {
    create
      .mockRejectedValueOnce(Object.assign(new Error('busy'), { status: 503 }))
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockRejectedValueOnce(Object.assign(new Error('rate limited'), { status: 429 }));
    const pending = new LlmService().generateJson(request).catch((error: unknown) => error);
    await vi.runAllTimersAsync();
    expect(await pending).toBeInstanceOf(BadGatewayException);
    expect(create).toHaveBeenCalledTimes(3);
  });

  it('fails fast on rejected requests such as a bad key or model', async () => {
    create.mockRejectedValue(Object.assign(new Error('bad key'), { status: 401 }));
    await expect(new LlmService().generateJson(request)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('refuses to run without a gateway address', async () => {
    const config = getConfig();
    const original = config.LLM_BASE_URL;
    config.LLM_BASE_URL = undefined;
    await expect(new LlmService().generateJson(request)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    config.LLM_BASE_URL = original;
    expect(create).not.toHaveBeenCalled();
  });

  it('maps tool calls in both directions in the provider-neutral format', async () => {
    create.mockResolvedValueOnce(
      completion(null, {
        tool_calls: [
          {
            id: 'call_1',
            type: 'function',
            function: { name: 'browser_navigate', arguments: '{"url":"https://app.test"}' },
          },
        ],
      }),
    );
    const service = new LlmService();
    const turn = await service.toolTurn({
      label: 'planner',
      system: 'explore',
      history: [{ role: 'user', content: 'go' }],
      tools: [
        {
          name: 'browser_navigate',
          description: 'Open a page',
          parameters: { $schema: 'x', type: 'object', properties: { url: { type: 'string' } } },
        },
      ],
    });
    expect(turn.calls).toEqual([
      { id: 'call_1', name: 'browser_navigate', args: { url: 'https://app.test' } },
    ]);
    const [body] = create.mock.calls[0];
    expect(body.tools[0].function.parameters).toEqual({
      type: 'object',
      properties: { url: { type: 'string' } },
    });

    const results = service.toolResultMessages([
      { callId: 'call_1', name: 'browser_navigate', response: { ok: true } },
    ]);
    create.mockResolvedValueOnce(completion('done'));
    await service.toolTurn({
      label: 'planner',
      system: 'explore',
      history: [{ role: 'user', content: 'go' }, turn.message, ...results],
      tools: [],
    });
    const followUp = create.mock.calls[1][0];
    expect(followUp.messages[2]).toEqual({
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: 'call_1',
          type: 'function',
          function: { name: 'browser_navigate', arguments: '{"url":"https://app.test"}' },
        },
      ],
    });
    expect(followUp.messages[3]).toEqual({
      role: 'tool',
      tool_call_id: 'call_1',
      content: '{"ok":true}',
    });
    expect(followUp.tools).toBeUndefined();
  });

  it('lists the model aliases the gateway serves', async () => {
    listModels.mockResolvedValueOnce({ data: [{ id: 'qi-default' }, { id: 'qi-fallback' }] });
    await expect(new LlmService().listModels()).resolves.toEqual(['qi-default', 'qi-fallback']);
  });
});
