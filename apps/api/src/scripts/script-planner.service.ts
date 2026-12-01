import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { Content } from '@google/genai';
import { CREDENTIAL_PLACEHOLDERS, SCRIPT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { ExplorationStep } from '@quality-intelligence/shared/types';
import { GeminiService } from '../ai/gemini.service';
import { buildInputPrompt } from '../ai/skill-prompt.service';
import { errorSummary } from '../common/utils/error-summary.util';
import type { EnvironmentSecrets } from '../projects/projects.service';
import { BrowserSession } from './browser-session';
import { blockedStatus, environmentOrigins } from './environment-origins';
import {
  EXPLORATION_SUMMARY_MAX_CHARS,
  NAVIGATE_TOOL,
  NAVIGATION_BLOCKED_MESSAGE,
  PLANNER_INSTRUCTIONS,
  PLANNER_MAX_STEPS,
  TOOL_RESULT_MAX_CHARS,
} from './scripts.constants';

export interface ExplorationRequest {
  label: string;
  standards: string;
  environment: EnvironmentSecrets;
  goal: Record<string, unknown>;
}

export interface ExplorationResult {
  steps: ExplorationStep[];
  summary: string;
  blockedStatus: number | null;
}

@Injectable()
export class BrowserSessionFactory {
  start(allowedOrigins: string[]): Promise<BrowserSession> {
    return BrowserSession.start(allowedOrigins);
  }
}

const SECTION_SEPARATOR = '\n\n---\n\n';

@Injectable()
export class ScriptPlannerService {
  private readonly logger = new Logger(ScriptPlannerService.name);

  constructor(
    private readonly gemini: GeminiService,
    private readonly sessions: BrowserSessionFactory,
  ) {}

  async explore({
    label,
    standards,
    environment,
    goal,
  }: ExplorationRequest): Promise<ExplorationResult> {
    this.gemini.assertConfigured();
    const origins = environmentOrigins(environment.baseUrl);
    const session = await this.sessions.start(origins).catch((error: unknown) => {
      this.logger.error(`${label}: browser session failed to start (${errorSummary(error)})`);
      throw new ServiceUnavailableException(SCRIPT_MESSAGES.browserUnavailable);
    });

    const steps: ExplorationStep[] = [];
    const history: Content[] = [
      {
        role: 'user',
        parts: [
          {
            text: buildInputPrompt({
              baseUrl: environment.baseUrl,
              credentials: {
                username: CREDENTIAL_PLACEHOLDERS.username,
                password: CREDENTIAL_PLACEHOLDERS.password,
              },
              ...goal,
            }),
          },
        ],
      },
    ];
    let summary = '';

    try {
      while (steps.length < PLANNER_MAX_STEPS) {
        const turn = await this.gemini.toolTurn({
          label,
          system: [standards, PLANNER_INSTRUCTIONS].join(SECTION_SEPARATOR),
          history,
          tools: session.tools,
        });
        history.push(turn.content);
        if (turn.calls.length === 0) {
          summary = turn.text.trim();
          break;
        }
        const responses = [];
        for (const call of turn.calls) {
          const result = await this.execute(session, environment, origins, call.name, call.args);
          steps.push({
            tool: call.name,
            args: call.args,
            ok: result.ok,
            summary: result.text.slice(0, EXPLORATION_SUMMARY_MAX_CHARS),
          });
          responses.push({
            name: call.name,
            response: { ok: result.ok, output: result.text.slice(0, TOOL_RESULT_MAX_CHARS) },
          });
        }
        history.push(this.gemini.toolResultContent(responses));
      }
    } finally {
      await session.close().catch(() => undefined);
    }
    return { steps, summary, blockedStatus: blockedStatus(steps.map((step) => step.summary)) };
  }

  private async execute(
    session: BrowserSession,
    environment: EnvironmentSecrets,
    origins: string[],
    name: string,
    args: Record<string, unknown>,
  ) {
    if (name === NAVIGATE_TOOL && !this.isAllowed(args.url, environment.baseUrl, origins)) {
      return { ok: false, text: NAVIGATION_BLOCKED_MESSAGE };
    }
    const result = await session
      .call(name, this.withSecrets(args, environment))
      .catch((error: unknown) => ({ ok: false, text: errorSummary(error) }));
    return { ok: result.ok, text: this.redact(result.text, environment) };
  }

  private isAllowed(url: unknown, baseUrl: string, origins: string[]): boolean {
    if (typeof url !== 'string') return false;
    try {
      return origins.includes(new URL(url, baseUrl).origin);
    } catch {
      return false;
    }
  }

  private withSecrets(args: Record<string, unknown>, environment: EnvironmentSecrets) {
    const serialized = JSON.stringify(args)
      .split(CREDENTIAL_PLACEHOLDERS.username)
      .join(this.jsonText(environment.testUsername ?? ''))
      .split(CREDENTIAL_PLACEHOLDERS.password)
      .join(this.jsonText(environment.testPassword ?? ''));
    return JSON.parse(serialized) as Record<string, unknown>;
  }

  private jsonText(value: string): string {
    return JSON.stringify(value).slice(1, -1);
  }

  private redact(text: string, environment: EnvironmentSecrets): string {
    const password = environment.testPassword;
    return password ? text.split(password).join(CREDENTIAL_PLACEHOLDERS.password) : text;
  }
}
