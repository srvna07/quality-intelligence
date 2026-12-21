import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import OpenAI from 'openai';
import type {
  ChatCompletion,
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions';
import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import { getConfig } from '../common/config/env.config';
import {
  AI_BACKOFF_BASE_MS,
  AI_BACKOFF_MAX_MS,
  AI_MAX_ATTEMPTS,
  AI_RETRYABLE_STATUSES,
  AI_TEMPERATURE,
} from '../common/constants';
import { errorSummary } from '../common/utils/error-summary.util';
import { recordLlmRetry, recordLlmUsage } from './llm-usage.context';
import type {
  JsonGenerationRequest,
  LlmMessage,
  LlmToolCall,
  LlmToolDefinition,
  ToolResult,
  ToolTurnRequest,
  ToolTurnResult,
} from './llm.types';
import { parseModelJson, validationFeedback } from './model-json';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const backoffDelay = (attempt: number) => {
  const exponential = Math.min(AI_BACKOFF_BASE_MS * 2 ** (attempt - 1), AI_BACKOFF_MAX_MS);
  return exponential / 2 + Math.random() * (exponential / 2);
};

const statusOf = (error: unknown): number | null => {
  const status = (error as { status?: unknown })?.status;
  return typeof status === 'number' ? status : null;
};

/** Connection failures and timeouts carry no status and are worth retrying. */
const isRetryable = (error: unknown) => {
  const status = statusOf(error);
  if (status !== null) return AI_RETRYABLE_STATUSES.includes(status);
  return error instanceof Error;
};

// JSON Schema keywords some providers reject in tool parameters.
const UNSUPPORTED_SCHEMA_KEYS = new Set(['$schema', '$id', '$comment']);

export const toProviderSchema = (schema: unknown): unknown => {
  if (Array.isArray(schema)) return schema.map(toProviderSchema);
  if (schema && typeof schema === 'object') {
    return Object.fromEntries(
      Object.entries(schema as Record<string, unknown>)
        .filter(([key]) => !UNSUPPORTED_SCHEMA_KEYS.has(key))
        .map(([key, value]) => [key, toProviderSchema(value)]),
    );
  }
  return schema;
};

const parseArgs = (raw: string | undefined): Record<string, unknown> => {
  const parsed = parseModelJson(raw ?? '{}');
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
};

const toWireMessage = (message: LlmMessage): ChatCompletionMessageParam => {
  switch (message.role) {
    case 'system':
      return { role: 'system', content: message.content };
    case 'user':
      return { role: 'user', content: message.content };
    case 'tool':
      return { role: 'tool', content: message.content, tool_call_id: message.toolCallId ?? '' };
    case 'assistant':
      return message.toolCalls?.length
        ? {
            role: 'assistant',
            content: message.content || null,
            tool_calls: message.toolCalls.map((call) => ({
              id: call.id,
              type: 'function' as const,
              function: { name: call.name, arguments: JSON.stringify(call.args) },
            })),
          }
        : { role: 'assistant', content: message.content };
  }
};

const toWireTool = (tool: LlmToolDefinition): ChatCompletionTool => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: toProviderSchema(tool.parameters) as Record<string, unknown>,
  },
});

/**
 * The single entry point for language-model calls. It talks to the LiteLLM gateway through
 * its OpenAI-compatible API, so the provider (Gemini by default) is chosen in the gateway's
 * config, not here. The OpenAI SDK is only the HTTP client; no OpenAI account is involved.
 */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private client: OpenAI | null = null;

  isConfigured(): boolean {
    return Boolean(getConfig().LLM_BASE_URL);
  }

  assertConfigured(): void {
    if (!this.isConfigured()) throw new ServiceUnavailableException(AI_MESSAGES.notConfigured);
  }

  modelAlias(): string {
    return getConfig().LLM_MODEL;
  }

  /** Asks the model for JSON, validates it with the schema and retries with feedback. */
  async generateJson<T>({ label, system, prompt, schema }: JsonGenerationRequest<T>): Promise<T> {
    this.assertConfigured();
    let feedback: string | null = null;
    for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt += 1) {
      const completion = await this.call(label, attempt, (signal) =>
        this.getClient().chat.completions.create(
          {
            model: this.modelAlias(),
            temperature: AI_TEMPERATURE,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: feedback ? `${prompt}\n\n${feedback}` : prompt },
            ],
          },
          { signal },
        ),
      );
      const text = completion?.choices[0]?.message?.content ?? null;
      if (text !== null) {
        const result = schema.safeParse(parseModelJson(text));
        if (result.success) return result.data;
        feedback = validationFeedback(result.error);
        this.logger.warn(`${label}: attempt ${attempt} returned output that failed validation`);
      }
      if (attempt < AI_MAX_ATTEMPTS) {
        recordLlmRetry();
        await sleep(backoffDelay(attempt));
      }
    }
    throw new BadGatewayException(AI_MESSAGES.failed);
  }

  /** One turn of a tool-using conversation. The caller executes the returned calls. */
  async toolTurn({ label, system, history, tools }: ToolTurnRequest): Promise<ToolTurnResult> {
    this.assertConfigured();
    for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt += 1) {
      const completion = await this.call(label, attempt, (signal) =>
        this.getClient().chat.completions.create(
          {
            model: this.modelAlias(),
            temperature: AI_TEMPERATURE,
            messages: [{ role: 'system', content: system }, ...history.map(toWireMessage)],
            tools: tools.length > 0 ? tools.map(toWireTool) : undefined,
          },
          { signal },
        ),
      );
      const reply = completion?.choices[0]?.message;
      if (reply) {
        const calls: LlmToolCall[] = (reply.tool_calls ?? []).flatMap((call, index) =>
          call.type === 'function'
            ? [
                {
                  id: call.id || `call_${index}`,
                  name: call.function.name,
                  args: parseArgs(call.function.arguments),
                },
              ]
            : [],
        );
        const text = reply.content ?? '';
        return {
          message: {
            role: 'assistant',
            content: text,
            toolCalls: calls.length ? calls : undefined,
          },
          calls,
          text,
        };
      }
      if (attempt < AI_MAX_ATTEMPTS) {
        recordLlmRetry();
        await sleep(backoffDelay(attempt));
      }
    }
    throw new BadGatewayException(AI_MESSAGES.failed);
  }

  toolResultMessages(results: ToolResult[]): LlmMessage[] {
    return results.map(({ callId, response }) => ({
      role: 'tool',
      toolCallId: callId,
      content: JSON.stringify(response),
    }));
  }

  /** Lists the model aliases the gateway exposes; used by the AI status endpoint. */
  async listModels(): Promise<string[]> {
    this.assertConfigured();
    const page = await this.getClient().models.list({
      signal: AbortSignal.timeout(getConfig().LLM_STATUS_TIMEOUT_MS),
    });
    return page.data.map((model) => model.id);
  }

  private async call(
    label: string,
    attempt: number,
    request: (signal: AbortSignal) => Promise<ChatCompletion>,
  ): Promise<ChatCompletion | null> {
    try {
      const completion = await request(AbortSignal.timeout(getConfig().LLM_REQUEST_TIMEOUT_MS));
      recordLlmUsage({
        promptTokens: completion.usage?.prompt_tokens,
        completionTokens: completion.usage?.completion_tokens,
        model: completion.model,
      });
      return completion;
    } catch (error) {
      const status = statusOf(error);
      if (!isRetryable(error)) {
        this.logger.error(`${label}: request rejected with status ${status ?? 'unknown'}`);
        throw new BadGatewayException(AI_MESSAGES.rejected);
      }
      this.logger.warn(`${label}: attempt ${attempt} failed (${errorSummary(error)})`);
      if (attempt >= AI_MAX_ATTEMPTS) throw new BadGatewayException(AI_MESSAGES.unavailable);
      return null;
    }
  }

  private getClient(): OpenAI {
    const config = getConfig();
    this.client ??= new OpenAI({
      baseURL: config.LLM_BASE_URL,
      // LiteLLM's virtual or master key. Local gateways without a key accept any value.
      apiKey: config.LLM_API_KEY ?? 'no-key',
      maxRetries: 0,
      timeout: config.LLM_REQUEST_TIMEOUT_MS,
    });
    return this.client;
  }
}
