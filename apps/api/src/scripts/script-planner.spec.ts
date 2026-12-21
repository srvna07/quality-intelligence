import type { LlmService } from '../ai/llm.service';
import type { EnvironmentSecrets } from '../projects/projects.service';
import type { BrowserSession } from './browser-session';
import { NAVIGATION_BLOCKED_MESSAGE, TOOL_NOT_ALLOWED_MESSAGE } from './scripts.constants';
import { ScriptPlannerService, type BrowserSessionFactory } from './script-planner.service';

const environment: EnvironmentSecrets = {
  id: 'env',
  projectId: 'project',
  baseUrl: 'https://shop.example.test',
  testUsername: 'kim',
  testPassword: 's3cret-pass',
};

type Execute = (
  session: BrowserSession,
  environment: EnvironmentSecrets,
  origins: string[],
  name: string,
  args: Record<string, unknown>,
) => Promise<{ ok: boolean; text: string }>;

describe('script planner tool safety', () => {
  const call = vi.fn(async (_name: string, args: Record<string, unknown>) => ({
    ok: true,
    text: `typed ${JSON.stringify(args)} with password s3cret-pass`,
  }));
  const session = { call, close: vi.fn() } as unknown as BrowserSession;
  const planner = new ScriptPlannerService({} as LlmService, {} as BrowserSessionFactory);
  const execute = (planner as unknown as { execute: Execute }).execute.bind(planner);

  beforeEach(() => call.mockClear());

  it('refuses tools outside the allow-list without touching the browser', async () => {
    const result = await execute(session, environment, [], 'browser_evaluate', {
      function: '() => document.cookie',
    });
    expect(result).toEqual({ ok: false, text: TOOL_NOT_ALLOWED_MESSAGE });
    expect(call).not.toHaveBeenCalled();
  });

  it('blocks navigation to another origin', async () => {
    const result = await execute(session, environment, [], 'browser_navigate', {
      url: 'https://attacker.example.com/steal',
    });
    expect(result).toEqual({ ok: false, text: NAVIGATION_BLOCKED_MESSAGE });
    expect(call).not.toHaveBeenCalled();
  });

  it('substitutes credential placeholders and masks the password in what the model sees', async () => {
    const result = await execute(session, environment, [], 'browser_type', {
      text: '{{TEST_PASSWORD}}',
    });
    expect(call.mock.calls[0]?.[1]).toEqual({ text: 's3cret-pass' });
    expect(result.ok).toBe(true);
    expect(result.text).not.toContain('s3cret-pass');
  });
});
