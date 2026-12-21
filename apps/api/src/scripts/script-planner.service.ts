import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { CREDENTIAL_PLACEHOLDERS, SCRIPT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { ExplorationStep } from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import type { LlmMessage, ToolResult } from '../ai/llm.types';
import { TOOL_OUTPUT_POLICY, UNTRUSTED_INPUT_POLICY, detectInjection } from '../ai/prompt-safety';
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
  PLANNER_TOOLS,
  TOOL_NOT_ALLOWED_MESSAGE,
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
    private readonly llm: LlmService,
    private readonly sessions: BrowserSessionFactory,
  ) {}

  async explore({
    label,
    standards,
    environment,
    goal,
  }: ExplorationRequest): Promise<ExplorationResult> {
    this.llm.assertConfigured();
    const origins = environmentOrigins(environment.baseUrl);
    const session = await this.sessions.start(origins).catch((error: unknown) => {
      this.logger.error(`${label}: browser session failed to start (${errorSummary(error)})`);
      throw new ServiceUnavailableException(SCRIPT_MESSAGES.browserUnavailable);
    });

    const steps: ExplorationStep[] = [];
    const history: LlmMessage[] = [
      {
        role: 'user',
        content: buildInputPrompt({
          baseUrl: environment.baseUrl,
          credentials: {
            username: CREDENTIAL_PLACEHOLDERS.username,
            password: CREDENTIAL_PLACEHOLDERS.password,
          },
          ...goal,
        }),
      },
    ];
    let summary = '';

    try {
      while (steps.length < PLANNER_MAX_STEPS) {
        const turn = await this.llm.toolTurn({
          label,
          system: [
            standards,
            PLANNER_INSTRUCTIONS,
            UNTRUSTED_INPUT_POLICY,
            TOOL_OUTPUT_POLICY,
          ].join(SECTION_SEPARATOR),
          history,
          tools: session.tools,
        });
        history.push(turn.message);
        if (turn.calls.length === 0) {
          summary = turn.text.trim();
          break;
        }
        const responses: ToolResult[] = [];
        for (const call of turn.calls) {
          const result = await this.execute(session, environment, origins, call.name, call.args);
          steps.push({
            tool: call.name,
            args: call.args,
            ok: result.ok,
            summary: result.text.slice(0, EXPLORATION_SUMMARY_MAX_CHARS),
          });
          responses.push({
            callId: call.id,
            name: call.name,
            response: { ok: result.ok, output: result.text.slice(0, TOOL_RESULT_MAX_CHARS) },
          });
        }
        history.push(...this.llm.toolResultMessages(responses));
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
    // The model may only use the declared browser tools, whatever it asks for.
    if (!(PLANNER_TOOLS as readonly string[]).includes(name)) {
      this.logger.warn(`Planner asked for a tool that is not allowed: ${name}`);
      return { ok: false, text: TOOL_NOT_ALLOWED_MESSAGE };
    }
    if (name === NAVIGATE_TOOL && !this.isAllowed(args.url, environment.baseUrl, origins)) {
      return { ok: false, text: NAVIGATION_BLOCKED_MESSAGE };
    }
    const result = await session
      .call(name, this.withSecrets(args, environment))
      .catch((error: unknown) => ({ ok: false, text: errorSummary(error) }));
    const text = this.redact(result.text, environment);
    const suspicious = detectInjection(text);
    if (suspicious.length > 0) {
      this.logger.warn(`Page content after ${name} looks like a prompt-injection attempt`);
    }
    return { ok: result.ok, text };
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
