import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { spawn, type ChildProcess } from 'child_process';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { createInterface } from 'readline';
import type { Prisma } from '@prisma/client';
import {
  ACTIVE_RUN_STATUSES,
  RUN_LOG_MAX_LENGTH,
  RUN_MESSAGES,
  type RunStatus,
  RUN_STEP_ERROR_MAX_CHARS,
} from '@quality-intelligence/shared/tokens';
import {
  runnerMessageSchema,
  type RunArtifact,
  type RunFailure,
  type RunStep,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { getConfig } from '../common/config/env.config';
import { childProcessEnv } from '../common/utils/child-env';
import { errorSummary } from '../common/utils/error-summary.util';
import { runDirectory } from '../common/utils/run-artifacts';
import { ProjectsService } from '../projects/projects.service';
import { RunEventsHub } from './run-events.hub';
import {
  RUNNER_ENV,
  RUNNER_MODULE,
  RUNNER_SCRIPT_FOLDER,
  RUN_EXIT_FAILED,
  RUN_EXIT_PASSED,
  REDACTED_SECRET,
  RUN_RESTARTED_MESSAGE,
  WINDOWS_PLATFORM,
} from './runs.constants';

export interface LiveRunState {
  logs: string[];
  steps: RunStep[];
  artifacts: RunArtifact[];
  failure: RunFailure | null;
  lastFrame: string | null;
  passed: boolean | null;
  stopRequested: boolean;
  timedOut: boolean;
  logLength: number;
}

interface ActiveRun {
  child: ChildProcess;
  state: LiveRunState;
  startedAt: Date;
  timer: NodeJS.Timeout;
}

const emptyState = (): LiveRunState => ({
  logs: [],
  steps: [],
  artifacts: [],
  failure: null,
  lastFrame: null,
  passed: null,
  stopRequested: false,
  timedOut: false,
  logLength: 0,
});

@Injectable()
export class RunnerService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RunnerService.name);
  private readonly queue: string[] = [];
  private readonly active = new Map<string, ActiveRun>();
  /** Runs taken off the queue whose process is being prepared; counted towards concurrency. */
  private readonly starting = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly hub: RunEventsHub,
  ) {}

  async onModuleInit(): Promise<void> {
    const { count } = await this.prisma.testRun.updateMany({
      where: { status: { in: [...ACTIVE_RUN_STATUSES] } },
      data: { status: 'error', errorMessage: RUN_RESTARTED_MESSAGE, finishedAt: new Date() },
    });
    if (count > 0) this.logger.warn(`Marked ${count} interrupted runs as errored`);
  }

  async onApplicationShutdown(): Promise<void> {
    this.queue.length = 0;
    await Promise.all([...this.active.keys()].map((runId) => this.stop(runId)));
  }

  enqueue(runId: string): void {
    this.queue.push(runId);
    this.pump();
  }

  liveState(runId: string): LiveRunState | null {
    return this.active.get(runId)?.state ?? null;
  }

  isQueued(runId: string): boolean {
    return this.queue.includes(runId);
  }

  async stop(runId: string): Promise<boolean> {
    // A run that is still starting is stopped as soon as its process exists.
    const pending = this.starting.get(runId);
    if (pending) await pending;
    const queuedIndex = this.queue.indexOf(runId);
    if (queuedIndex >= 0) {
      this.queue.splice(queuedIndex, 1);
      await this.finish(runId, 'stopped', emptyState(), null, RUN_MESSAGES.stoppedByUser);
      return true;
    }
    const run = this.active.get(runId);
    if (!run) return false;
    run.state.stopRequested = true;
    this.kill(run.child);
    return true;
  }

  private pump(): void {
    const max = getConfig().RUNNER_MAX_CONCURRENCY;
    while (this.active.size + this.starting.size < max && this.queue.length > 0) {
      const runId = this.queue.shift();
      if (runId) {
        const started = this.start(runId)
          .catch(async (error: unknown) => {
            this.logger.error(`Run ${runId} could not start (${errorSummary(error)})`);
            await this.finish(runId, 'error', emptyState(), null, RUN_MESSAGES.runnerUnavailable);
          })
          .finally(() => {
            this.starting.delete(runId);
            this.pump();
          });
        this.starting.set(runId, started);
      }
    }
  }

  private async start(runId: string): Promise<void> {
    const run = await this.prisma.testRun.findUniqueOrThrow({
      where: { id: runId },
      include: { scriptVersion: true, script: { select: { fileName: true } } },
    });
    const environment = await this.projects.getEnvironmentSecrets(run.environmentId);
    const directory = runDirectory(runId);
    const scriptDirectory = join(directory, RUNNER_SCRIPT_FOLDER);
    await mkdir(scriptDirectory, { recursive: true });
    const scriptPath = join(scriptDirectory, run.script.fileName);
    await writeFile(scriptPath, run.scriptVersion.code, 'utf8');

    const config = getConfig();
    const child = spawn(config.RUNNER_PYTHON, ['-m', RUNNER_MODULE, scriptPath], {
      cwd: scriptDirectory,
      env: childProcessEnv({
        [RUNNER_ENV.browsersPath]: config.PLAYWRIGHT_BROWSERS_PATH,
        [RUNNER_ENV.pythonPath]: config.RUNNER_DIR,
        [RUNNER_ENV.baseUrl]: environment.baseUrl,
        [RUNNER_ENV.outputDir]: directory,
        [RUNNER_ENV.username]: environment.testUsername ?? '',
        [RUNNER_ENV.password]: environment.testPassword ?? '',
        [RUNNER_ENV.unbuffered]: '1',
        [RUNNER_ENV.ioEncoding]: 'utf-8',
      }),
      detached: process.platform !== WINDOWS_PLATFORM,
      windowsHide: true,
    });

    const state = emptyState();
    const startedAt = new Date();
    const timer = setTimeout(() => {
      state.timedOut = true;
      this.kill(child);
    }, config.RUN_TIMEOUT_SECONDS * 1000);
    this.active.set(runId, { child, state, startedAt, timer });

    await this.prisma.testRun.update({
      where: { id: runId },
      data: { status: 'running', startedAt },
    });
    this.hub.publish(runId, { type: 'status', status: 'running' });

    createInterface({ input: child.stdout! }).on('line', (line) =>
      this.handleRunnerLine(runId, state, line, environment.testPassword),
    );
    createInterface({ input: child.stderr! }).on('line', (line) =>
      this.appendLog(runId, state, this.redact(line, environment.testPassword)),
    );

    child.on('error', (error) => {
      this.appendLog(runId, state, `${RUN_MESSAGES.runnerUnavailable} (${errorSummary(error)})`);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      void this.complete(runId, state, startedAt, code);
    });
  }

  private handleRunnerLine(
    runId: string,
    state: LiveRunState,
    line: string,
    password: string | null,
  ): void {
    let raw: unknown;
    try {
      raw = JSON.parse(line);
    } catch {
      this.appendLog(runId, state, this.redact(line, password));
      return;
    }
    const parsed = runnerMessageSchema.safeParse(raw);
    if (!parsed.success) return;
    const message = parsed.data;
    switch (message.type) {
      case 'log':
        this.appendLog(runId, state, this.redact(message.line, password));
        break;
      case 'frame':
        state.lastFrame = message.data;
        this.hub.publish(runId, { type: 'frame', data: message.data });
        break;
      case 'step': {
        const step = message.step.error
          ? {
              ...message.step,
              error: this.redact(message.step.error, password).slice(0, RUN_STEP_ERROR_MAX_CHARS),
            }
          : message.step;
        state.steps.push(step);
        this.hub.publish(runId, { type: 'step', step });
        break;
      }
      case 'artifact':
        if (!state.artifacts.some((item) => item.name === message.artifact.name)) {
          state.artifacts.push(message.artifact);
          this.hub.publish(runId, { type: 'artifact', artifact: message.artifact });
        }
        break;
      case 'failure':
        if (!state.failure) {
          state.failure = {
            ...message.failure,
            message: this.redact(message.failure.message, password),
            traceback: this.redact(message.failure.traceback, password),
          };
          this.hub.publish(runId, { type: 'failure', failure: state.failure });
        }
        break;
      case 'result':
        state.passed = message.passed;
        break;
    }
  }

  private async complete(
    runId: string,
    state: LiveRunState,
    startedAt: Date,
    code: number | null,
  ): Promise<void> {
    const status = this.resolveStatus(state, code);
    const errorMessage = state.timedOut
      ? RUN_MESSAGES.timedOut
      : state.stopRequested
        ? RUN_MESSAGES.stoppedByUser
        : status === 'error'
          ? RUN_MESSAGES.runnerUnavailable
          : null;
    await this.finish(runId, status, state, startedAt, errorMessage);
  }

  private resolveStatus(state: LiveRunState, code: number | null): RunStatus {
    if (state.stopRequested) return 'stopped';
    if (state.timedOut) return 'error';
    if (state.passed === true && code === RUN_EXIT_PASSED) return 'passed';
    if (state.passed === false || code === RUN_EXIT_FAILED) return 'failed';
    return 'error';
  }

  private async finish(
    runId: string,
    status: RunStatus,
    state: LiveRunState,
    startedAt: Date | null,
    errorMessage: string | null,
  ): Promise<void> {
    this.active.delete(runId);
    const finishedAt = new Date();
    await this.prisma.testRun
      .update({
        where: { id: runId },
        data: {
          status,
          finishedAt,
          durationMs: startedAt ? finishedAt.getTime() - startedAt.getTime() : null,
          errorMessage,
          failure: (state.failure ?? undefined) as Prisma.InputJsonValue | undefined,
          logs: state.logs.join('\n').slice(-RUN_LOG_MAX_LENGTH),
          steps: state.steps as unknown as Prisma.InputJsonValue,
          artifacts: state.artifacts as unknown as Prisma.InputJsonValue,
        },
      })
      .catch((error: unknown) =>
        this.logger.error(`Run ${runId} result could not be saved (${errorSummary(error)})`),
      );
    this.hub.publish(runId, { type: 'done', status });
    this.pump();
  }

  private appendLog(runId: string, state: LiveRunState, line: string): void {
    if (state.logLength < RUN_LOG_MAX_LENGTH) {
      state.logs.push(line);
      state.logLength += line.length + 1;
    }
    this.hub.publish(runId, { type: 'log', line });
  }

  private redact(text: string, password: string | null): string {
    return password ? text.split(password).join(REDACTED_SECRET) : text;
  }

  private kill(child: ChildProcess): void {
    if (child.pid === undefined || child.exitCode !== null) return;
    if (process.platform === WINDOWS_PLATFORM) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      return;
    }
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      child.kill('SIGKILL');
    }
  }
}
