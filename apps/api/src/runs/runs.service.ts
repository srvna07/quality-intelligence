import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { existsSync } from 'fs';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  ACTIVE_RUN_STATUSES,
  ENVIRONMENT_LABELS,
  RUN_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import {
  runArtifactSchema,
  runFailureSchema,
  runListQuerySchema,
  runStepSchema,
  type TestRun,
  type TestRunDetail,
  type TestRunPage,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { runArtifactPath } from '../common/utils/run-artifacts';
import { RunnerService } from './runner.service';

const artifactsSchema = z.array(runArtifactSchema);
const stepsSchema = z.array(runStepSchema);

const runInclude = {
  environment: { select: { name: true } },
  script: { select: { fileName: true, testCase: { select: { title: true } } } },
  scriptVersion: { select: { version: true } },
} satisfies Prisma.TestRunInclude;

type RunRow = Prisma.TestRunGetPayload<{ include: typeof runInclude }>;

const runOrder = ({
  sort,
  order,
}: z.output<typeof runListQuerySchema>): Prisma.TestRunOrderByWithRelationInput =>
  sort === 'durationMs' ? { durationMs: { sort: order, nulls: 'last' } } : { createdAt: order };

const toRun = (row: RunRow): TestRun => ({
  id: row.id,
  projectId: row.projectId,
  environmentId: row.environmentId,
  environmentName: ENVIRONMENT_LABELS[row.environment.name],
  scriptId: row.scriptId,
  scriptFileName: row.script.fileName,
  scriptVersion: row.scriptVersion.version,
  testCaseTitle: row.script.testCase.title,
  status: row.status,
  startedAt: row.startedAt,
  finishedAt: row.finishedAt,
  durationMs: row.durationMs,
  errorMessage: row.errorMessage,
  failure: runFailureSchema.nullable().catch(null).parse(row.failure),
  artifacts: artifactsSchema.catch([]).parse(row.artifacts),
  createdAt: row.createdAt,
});

export interface ArtifactFile {
  path: string;
  name: string;
}

@Injectable()
export class RunsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: RunnerService,
  ) {}

  async create(
    projectId: string,
    environmentId: string,
    scriptId: string,
    userId: string,
  ): Promise<TestRun> {
    const script = await this.prisma.testScript.findFirst({
      where: { id: scriptId, projectId },
      select: { currentVersionId: true },
    });
    if (!script) throw new NotFoundException(RUN_MESSAGES.notFound);
    if (!script.currentVersionId) throw new BadRequestException(RUN_MESSAGES.scriptHasNoVersion);

    const row = await this.prisma.testRun.create({
      data: {
        projectId,
        environmentId,
        scriptId,
        scriptVersionId: script.currentVersionId,
        createdById: userId,
      },
      include: runInclude,
    });
    this.runner.enqueue(row.id);
    return toRun(row);
  }

  async list(projectId: string, query: z.output<typeof runListQuerySchema>): Promise<TestRunPage> {
    const where: Prisma.TestRunWhereInput = {
      projectId,
      scriptId: query.scriptId,
      status: query.status,
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.testRun.count({ where }),
      this.prisma.testRun.findMany({
        where,
        include: runInclude,
        orderBy: [runOrder(query), { id: query.order }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toRun), total, page: query.page, pageSize: query.pageSize };
  }

  async get(projectId: string, runId: string): Promise<TestRunDetail> {
    const row = await this.findRow(projectId, runId);
    const live = this.runner.liveState(runId);
    const run = toRun(row);
    if (live) {
      return {
        ...run,
        artifacts: live.artifacts,
        logs: live.logs.join('\n'),
        steps: live.steps,
      };
    }
    return { ...run, logs: row.logs, steps: stepsSchema.catch([]).parse(row.steps) };
  }

  async stop(projectId: string, runId: string): Promise<TestRun> {
    const row = await this.findRow(projectId, runId);
    if (!ACTIVE_RUN_STATUSES.includes(row.status)) {
      throw new BadRequestException(RUN_MESSAGES.notActive);
    }
    const stopped = await this.runner.stop(runId);
    if (!stopped) throw new BadRequestException(RUN_MESSAGES.notActive);
    return toRun(await this.findRow(projectId, runId));
  }

  async artifact(projectId: string, runId: string, name: string): Promise<ArtifactFile> {
    const run = await this.get(projectId, runId);
    const artifact = run.artifacts.find((item) => item.name === name);
    const path = artifact ? runArtifactPath(runId, artifact.name) : null;
    if (!path || !existsSync(path)) throw new NotFoundException(RUN_MESSAGES.artifactNotFound);
    return { path, name };
  }

  async findForSocket(runId: string) {
    return this.prisma.testRun.findUnique({
      where: { id: runId },
      select: { id: true, status: true },
    });
  }

  private async findRow(projectId: string, runId: string): Promise<RunRow> {
    const row = await this.prisma.testRun.findFirst({
      where: { id: runId, projectId },
      include: runInclude,
    });
    if (!row) throw new NotFoundException(RUN_MESSAGES.notFound);
    return row;
  }
}
