import { AsyncLocalStorage } from 'async_hooks';
import type { LlmUsage, SkillUse } from './llm.types';

const storage = new AsyncLocalStorage<LlmUsage>();

export const emptyUsage = (): LlmUsage => ({
  calls: 0,
  promptTokens: 0,
  completionTokens: 0,
  retries: 0,
  model: null,
  skillUses: [],
});

/** Runs work with a fresh usage counter that every LLM call inside it adds to. */
export function trackLlmUsage<T>(work: () => Promise<T>): { usage: LlmUsage; result: Promise<T> } {
  const usage = emptyUsage();
  return { usage, result: storage.run(usage, work) };
}

export function recordLlmUsage(entry: {
  promptTokens?: number | null;
  completionTokens?: number | null;
  model?: string | null;
}): void {
  const usage = storage.getStore();
  if (!usage) return;
  usage.calls += 1;
  usage.promptTokens += entry.promptTokens ?? 0;
  usage.completionTokens += entry.completionTokens ?? 0;
  if (entry.model) usage.model = entry.model;
}

/** Counts a failed attempt that the client is about to retry. */
export function recordLlmRetry(): void {
  const usage = storage.getStore();
  if (usage) usage.retries += 1;
}

/** Notes skills loaded inside an AI job. Returns false outside a job, so the caller records them. */
export function recordSkillUses(uses: SkillUse[]): boolean {
  const usage = storage.getStore();
  if (!usage) return false;
  usage.skillUses.push(...uses);
  return true;
}
