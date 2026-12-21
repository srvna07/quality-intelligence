import { readFileSync } from 'fs';
import { join } from 'path';
import { BadGatewayException } from '@nestjs/common';
import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import { recordLlmUsage } from '../../src/ai/llm-usage.context';
import type { JsonGenerationRequest, ToolTurnResult } from '../../src/ai/llm.types';
import type { BrowserSession } from '../../src/scripts/browser-session';
import { AI_FAILURE_MARKER } from './ai-markers';

const FIXTURES_DIR = join(__dirname, '..', 'fixtures');

export const FIXTURE_BY_LABEL: Record<string, string> = {
  'requirement analysis': 'requirement-analysis.json',
  'test scenario design': 'test-scenarios.json',
  'test case generation': 'test-cases.json',
  'script generator': 'playwright-script.json',
  'script healer': 'test-healing.json',
  'coverage analysis': 'coverage-analysis.json',
  'test case review': 'test-case-review.json',
  'failure triage': 'failure-triage.json',
  'defect report': 'defect-report.json',
  'quality insights': 'quality-insights.json',
  'work item assessment': 'work-item-assessment.json',
  'duplicate detection': 'duplicate-detection.json',
};

export const readFixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES_DIR, name), 'utf8'));

/**
 * Stands in for LlmService at the model boundary: real prompts are built and real schemas
 * validate the recorded fixture replies, but no network call is made.
 */
export class FakeLlmService {
  readonly calls: string[] = [];
  readonly prompts: { label: string; prompt: string; system: string }[] = [];
  failNext: Error | null = null;
  /** Replies to use instead of the recorded fixture, by call label. */
  readonly overrides = new Map<string, unknown>();
  delayMs = 0;

  private async think() {
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
  }

  isConfigured() {
    return true;
  }

  assertConfigured() {
    return undefined;
  }

  modelAlias() {
    return 'qi-default';
  }

  async listModels() {
    return ['qi-default', 'qi-fallback'];
  }

  async generateJson<T>({ label, prompt, system, schema }: JsonGenerationRequest<T>): Promise<T> {
    this.calls.push(label);
    this.prompts.push({ label, prompt, system });
    recordLlmUsage({ promptTokens: 100, completionTokens: 50, model: 'fake/gemini' });
    await this.think();
    if (prompt.includes(AI_FAILURE_MARKER)) throw new BadGatewayException(AI_MESSAGES.failed);
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    const reply = this.overrides.has(label)
      ? this.overrides.get(label)
      : readFixture(FIXTURE_BY_LABEL[label]);
    return schema.parse(reply);
  }

  async toolTurn(): Promise<ToolTurnResult> {
    this.calls.push('planner turn');
    await this.think();
    return {
      message: { role: 'assistant', content: 'Explored the todo page.' },
      calls: [],
      text: 'The textbox "What needs to be done?" adds a todo when Enter is pressed.',
    };
  }

  toolResultMessages() {
    return [];
  }
}

export class FakeBrowserSessionFactory {
  async start(): Promise<BrowserSession> {
    return {
      tools: [],
      call: async () => ({ ok: true, text: '' }),
      close: async () => undefined,
    } as unknown as BrowserSession;
  }
}
