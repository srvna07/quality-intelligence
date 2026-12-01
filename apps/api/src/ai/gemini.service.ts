import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GoogleGenAI, type Content, type FunctionDeclaration, type Part } from '@google/genai';
import type { ZodType } from 'zod';
import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import { getConfig } from '../common/config/env.config';
import {
  AI_BACKOFF_BASE_MS,
  AI_BACKOFF_MAX_MS,
  AI_JSON_MIME_TYPE,
  AI_MAX_ATTEMPTS,
  AI_REQUEST_TIMEOUT_MS,
  AI_RETRYABLE_STATUSES,
  AI_TEMPERATURE,
} from '../common/constants';
import { errorSummary } from '../common/utils/error-summary.util';
import { parseModelJson, validationFeedback } from './model-json';

export interface JsonGenerationRequest<T> {
  label: string;
  system: string;
  prompt: string;
  schema: ZodType<T>;
}

export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
}

export interface ToolTurnRequest {
  label: string;
  system: string;
  history: Content[];
  tools: FunctionDeclaration[];
}

export interface ToolTurnResult {
  content: Content;
  calls: ToolCall[];
  text: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const backoffDelay = (attempt: number) => {
  const exponential = Math.min(AI_BACKOFF_BASE_MS * 2 ** (attempt - 1), AI_BACKOFF_MAX_MS);
  return exponential / 2 + Math.random() * (exponential / 2);
};

const statusOf = (error: unknown): number | null => {
  const status = (error as { status?: unknown })?.status;
  return typeof status === 'number' ? status : null;
};

const isRetryable = (error: unknown) => {
  const status = statusOf(error);
  if (status !== null) return AI_RETRYABLE_STATUSES.includes(status);
  return error instanceof Error;
};

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private client: GoogleGenAI | null = null;

  isConfigured(): boolean {
    return Boolean(getConfig().GEMINI_API_KEY);
  }

  async generateJson<T>({ label, system, prompt, schema }: JsonGenerationRequest<T>): Promise<T> {
    this.assertConfigured();
    let feedback: string | null = null;
    for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt += 1) {
      const text = await this.call(label, attempt, () =>
        this.getClient().models.generateContent({
          model: getConfig().GEMINI_MODEL,
          contents: feedback ? `${prompt}\n\n${feedback}` : prompt,
          config: {
            systemInstruction: system,
            responseMimeType: AI_JSON_MIME_TYPE,
            temperature: AI_TEMPERATURE,
            abortSignal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
          },
        }),
      ).then((response) => response?.text ?? null);

      if (text !== null) {
        const result = schema.safeParse(parseModelJson(text));
        if (result.success) return result.data;
        feedback = validationFeedback(result.error);
        this.logger.warn(`${label}: attempt ${attempt} returned output that failed validation`);
      }
      if (attempt < AI_MAX_ATTEMPTS) await sleep(backoffDelay(attempt));
    }
    throw new BadGatewayException(AI_MESSAGES.failed);
  }

  async toolTurn({ label, system, history, tools }: ToolTurnRequest): Promise<ToolTurnResult> {
    this.assertConfigured();
    for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt += 1) {
      const response = await this.call(label, attempt, () =>
        this.getClient().models.generateContent({
          model: getConfig().GEMINI_MODEL,
          contents: history,
          config: {
            systemInstruction: system,
            temperature: AI_TEMPERATURE,
            tools: [{ functionDeclarations: tools }],
            abortSignal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS),
          },
        }),
      );
      const content = response?.candidates?.[0]?.content;
      if (content) {
        const calls = (response?.functionCalls ?? []).map((call) => ({
          name: call.name ?? '',
          args: (call.args ?? {}) as Record<string, unknown>,
        }));
        return { content, calls, text: response?.text ?? '' };
      }
      if (attempt < AI_MAX_ATTEMPTS) await sleep(backoffDelay(attempt));
    }
    throw new BadGatewayException(AI_MESSAGES.failed);
  }

  toolResultContent(results: { name: string; response: Record<string, unknown> }[]): Content {
    const parts: Part[] = results.map(({ name, response }) => ({
      functionResponse: { name, response },
    }));
    return { role: 'user', parts };
  }

  private async call<R>(
    label: string,
    attempt: number,
    request: () => Promise<R>,
  ): Promise<R | null> {
    try {
      return await request();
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

  assertConfigured(): void {
    if (!this.isConfigured()) throw new ServiceUnavailableException(AI_MESSAGES.notConfigured);
  }

  private getClient(): GoogleGenAI {
    this.client ??= new GoogleGenAI({ apiKey: getConfig().GEMINI_API_KEY });
    return this.client;
  }
}
