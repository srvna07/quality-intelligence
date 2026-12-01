import { readFileSync } from 'fs';
import { join } from 'path';
import { BadGatewayException } from '@nestjs/common';
import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { JsonGenerationRequest, ToolTurnResult } from '../../src/ai/gemini.service';
import type { BrowserSession } from '../../src/scripts/browser-session';
import { AI_FAILURE_MARKER } from './ai-markers';

const FIXTURES_DIR = join(__dirname, '..', 'fixtures');

export const FIXTURE_BY_LABEL: Record<string, string> = {
  'requirement analysis': 'requirement-analysis.json',
  'test scenario design': 'test-scenarios.json',
  'test case generation': 'test-cases.json',
  'script generator': 'playwright-script.json',
  'script healer': 'test-healing.json',
};

export const readFixture = (name: string): unknown =>
  JSON.parse(readFileSync(join(FIXTURES_DIR, name), 'utf8'));

export class FakeGeminiService {
  readonly calls: string[] = [];
  failNext: Error | null = null;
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

  async generateJson<T>({ label, prompt, schema }: JsonGenerationRequest<T>): Promise<T> {
    this.calls.push(label);
    await this.think();
    if (prompt.includes(AI_FAILURE_MARKER)) throw new BadGatewayException(AI_MESSAGES.failed);
    if (this.failNext) {
      const error = this.failNext;
      this.failNext = null;
      throw error;
    }
    return schema.parse(readFixture(FIXTURE_BY_LABEL[label]));
  }

  async toolTurn(): Promise<ToolTurnResult> {
    this.calls.push('planner turn');
    await this.think();
    return {
      content: { role: 'model', parts: [{ text: 'Explored the todo page.' }] },
      calls: [],
      text: 'The textbox "What needs to be done?" adds a todo when Enter is pressed.',
    };
  }

  toolResultContent() {
    return { role: 'user', parts: [] };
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
