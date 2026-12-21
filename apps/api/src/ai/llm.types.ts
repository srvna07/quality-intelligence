import type { ZodType } from 'zod';

/**
 * Provider-neutral message and tool types. They follow the OpenAI chat shape because the
 * LiteLLM gateway speaks it for every provider, but nothing outside `LlmService` depends on
 * a vendor SDK.
 */
export type LlmRole = 'system' | 'user' | 'assistant' | 'tool';

export interface LlmToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LlmMessage {
  role: LlmRole;
  content: string;
  /** Present on assistant messages that asked for tools. */
  toolCalls?: LlmToolCall[];
  /** Present on tool messages: the call this result answers. */
  toolCallId?: string;
}

export interface LlmToolDefinition {
  name: string;
  description: string;
  /** JSON Schema for the tool arguments. */
  parameters: Record<string, unknown>;
}

export interface JsonGenerationRequest<T> {
  /** Short label used in logs, usage records and test fixtures. */
  label: string;
  system: string;
  prompt: string;
  schema: ZodType<T>;
}

export interface ToolTurnRequest {
  label: string;
  system: string;
  history: LlmMessage[];
  tools: LlmToolDefinition[];
}

export interface ToolTurnResult {
  /** The assistant message to append to the history. */
  message: LlmMessage;
  calls: LlmToolCall[];
  text: string;
}

export interface ToolResult {
  callId: string;
  name: string;
  response: Record<string, unknown>;
}

export interface LlmUsage {
  calls: number;
  promptTokens: number;
  completionTokens: number;
  /** Attempts that failed and were retried (transient errors or output that failed validation). */
  retries: number;
  model: string | null;
  /** Skills loaded into prompts during the work, recorded as executions when the job ends. */
  skillUses: SkillUse[];
}

export interface SkillUse {
  skillId: string;
  versionId: string;
  stage: string;
  role: 'primary' | 'supporting';
  score: number | null;
  reasons: string[];
}
