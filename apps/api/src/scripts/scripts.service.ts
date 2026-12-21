import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { existsSync } from 'fs';
import { Prisma } from '@prisma/client';
import {
  SCRIPT_MESSAGES,
  SKILL_SLUGS,
  type ScriptSource,
} from '@quality-intelligence/shared/tokens';
import {
  explorationStepSchema,
  playwrightScriptOutputSchema,
  runFailureSchema,
  testHealingOutputSchema,
  type ExplorationStep,
  type HealingProposal,
  type ScriptVersionData,
  type TestScriptDetail,
  type TestScriptSummary,
  type TestScriptVersion,
} from '@quality-intelligence/shared/types';
import { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { runArtifactPath, TRACE_ARTIFACT_NAME } from '../common/utils/run-artifacts';
import { ProjectsService } from '../projects/projects.service';
import { TestDesignService } from '../test-design/test-design.service';
import { ScriptPlannerService } from './script-planner.service';
import { ASSERTION_PATTERN, SLEEP_PATTERN, STEP_BLOCK_PATTERN } from './scripts.constants';
import { readTraceActions } from './trace-reader';

const APPROVED = 'approved';
const PENDING = 'pending';
const FAILED_RUN = 'failed';

const SCRIPT_QUALITY_RULES = [
  { valid: (code: string) => !SLEEP_PATTERN.test(code), message: SCRIPT_MESSAGES.sleepNotAllowed },
  {
    valid: (code: string) => ASSERTION_PATTERN.test(code),
    message: SCRIPT_MESSAGES.assertionRequired,
  },
  { valid: (code: string) => STEP_BLOCK_PATTERN.test(code), message: SCRIPT_MESSAGES.stepRequired },
];

const withQualityRules = <T extends { code: string }>(schema: z.ZodType<T>) =>
  SCRIPT_QUALITY_RULES.reduce<z.ZodType<T>>(
    (current, rule) =>
      current.refine((output) => rule.valid(output.code), {
        message: rule.message,
        path: ['code'],
      }),
    schema,
  );

const generatedScriptSchema = withQualityRules(playwrightScriptOutputSchema);
const healedScriptSchema = withQualityRules(testHealingOutputSchema);
const explorationSchema = z.array(explorationStepSchema);

const scriptInclude = {
  testCase: { select: { title: true } },
  currentVersion: true,
  _count: { select: { proposals: { where: { status: PENDING } } } },
} satisfies Prisma.TestScriptInclude;

type ScriptRow = Prisma.TestScriptGetPayload<{ include: typeof scriptInclude }>;
type VersionRow = Prisma.TestScriptVersionGetPayload<object>;
type ProposalRow = Prisma.HealingProposalGetPayload<{ include: { baseVersion: true } }>;

const requireVersion = (row: ScriptRow) => {
  if (!row.currentVersion) throw new NotFoundException(SCRIPT_MESSAGES.versionNotFound);
  return row.currentVersion;
};

const toSummary = (row: ScriptRow): TestScriptSummary => {
  const version = requireVersion(row);
  return {
    id: row.id,
    projectId: row.projectId,
    testCaseId: row.testCaseId,
    testCaseTitle: row.testCase.title,
    fileName: row.fileName,
    currentVersion: version.version,
    currentSource: version.source,
    pendingProposals: row._count.proposals,
    updatedAt: row.updatedAt,
  };
};

const toDetail = (row: ScriptRow): TestScriptDetail => {
  const version = requireVersion(row);
  return {
    ...toSummary(row),
    currentVersionId: version.id,
    code: version.code,
    notes: version.notes,
  };
};

const toVersion = (row: VersionRow): TestScriptVersion => ({
  id: row.id,
  scriptId: row.scriptId,
  version: row.version,
  code: row.code,
  source: row.source,
  changeNote: row.changeNote,
  exploration: explorationSchema.parse(row.exploration),
  createdAt: row.createdAt,
});

const toProposal = (row: ProposalRow): HealingProposal => ({
  id: row.id,
  scriptId: row.scriptId,
  runId: row.runId,
  baseVersion: row.baseVersion.version,
  baseCode: row.baseVersion.code,
  proposedCode: row.proposedCode,
  rootCause: row.rootCause,
  fixSummary: row.fixSummary,
  confidence: row.confidence,
  status: row.status,
  createdAt: row.createdAt,
});

interface NewVersion {
  code: string;
  source: ScriptSource;
  changeNote: string | null;
  notes?: string[];
  exploration?: ExplorationStep[];
  skillVersionId?: string | null;
}

@Injectable()
export class ScriptsService {
  private readonly lock = new InFlightLock(SCRIPT_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
    private readonly planner: ScriptPlannerService,
    private readonly projects: ProjectsService,
    private readonly testDesign: TestDesignService,
  ) {}

  async list(projectId: string): Promise<TestScriptSummary[]> {
    const rows = await this.prisma.testScript.findMany({
      where: { projectId, currentVersionId: { not: null } },
      include: scriptInclude,
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map(toSummary);
  }

  async get(projectId: string, scriptId: string): Promise<TestScriptDetail> {
    return toDetail(await this.findRow(projectId, scriptId));
  }

  async versions(projectId: string, scriptId: string): Promise<TestScriptVersion[]> {
    await this.findRow(projectId, scriptId);
    const rows = await this.prisma.testScriptVersion.findMany({
      where: { scriptId },
      orderBy: { version: 'desc' },
    });
    return rows.map(toVersion);
  }

  async saveVersion(
    projectId: string,
    scriptId: string,
    data: ScriptVersionData,
  ): Promise<TestScriptDetail> {
    await this.findRow(projectId, scriptId);
    await this.addVersion(scriptId, {
      code: data.code,
      source: 'manual',
      changeNote: data.changeNote ?? null,
    });
    return this.get(projectId, scriptId);
  }

  generate(
    projectId: string,
    environmentId: string,
    testCaseId: string,
  ): Promise<TestScriptDetail> {
    return this.lock.run(`generate:${testCaseId}`, async () => {
      const testCase = await this.testDesign.getTestCase(projectId, testCaseId);
      if (testCase.status !== APPROVED) {
        throw new BadRequestException(SCRIPT_MESSAGES.testCaseNotApproved);
      }
      const environment = await this.projects.getEnvironmentSecrets(environmentId);
      const standards = await this.prompts.standards();
      const goal = {
        testCase: {
          title: testCase.title,
          objective: testCase.objective,
          preconditions: testCase.preconditions,
          steps: testCase.steps,
          testData: testCase.testData,
        },
      };
      const exploration = await this.planner.explore({
        label: 'script planner',
        standards,
        environment,
        goal,
      });
      this.assertReachable(exploration.blockedStatus, environment.baseUrl);

      const stepInput = {
        ...goal,
        explorationLog: exploration.steps,
        explorationSummary: exploration.summary,
      };
      const prompt = await this.prompts.load(
        SKILL_SLUGS.playwrightPythonScript,
        'playwrightScript',
        {
          projectId,
          input: stepInput,
        },
      );
      const output = await this.llm.generateJson({
        label: 'script generator',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: generatedScriptSchema,
      });

      const script = await this.prisma.testScript.upsert({
        where: { testCaseId },
        create: { projectId, testCaseId, fileName: output.fileName },
        update: { fileName: output.fileName },
      });
      await this.addVersion(script.id, {
        code: output.code,
        source: 'generated',
        changeNote: null,
        notes: output.notes,
        exploration: exploration.steps,
        skillVersionId: prompt.skillVersionId,
      });
      return this.get(projectId, script.id);
    });
  }

  heal(projectId: string, scriptId: string, runId: string): Promise<HealingProposal> {
    return this.lock.run(`heal:${scriptId}`, async () => {
      const script = await this.findRow(projectId, scriptId);
      const run = await this.prisma.testRun.findFirst({
        where: { id: runId, scriptId, projectId },
      });
      if (!run) throw new NotFoundException(SCRIPT_MESSAGES.runNotFound);
      if (run.status !== FAILED_RUN) throw new BadRequestException(SCRIPT_MESSAGES.runNotFailed);

      const baseVersion = await this.prisma.testScriptVersion.findUniqueOrThrow({
        where: { id: run.scriptVersionId },
      });
      const testCase = await this.testDesign.getTestCase(projectId, script.testCaseId);
      const environment = await this.projects.getEnvironmentSecrets(run.environmentId);
      const tracePath = runArtifactPath(run.id, TRACE_ARTIFACT_NAME);
      const traceActions = existsSync(tracePath) ? await readTraceActions(tracePath) : [];
      const failure = runFailureSchema.nullable().catch(null).parse(run.failure);
      const standards = await this.prompts.standards();

      const goal = {
        testCase: { title: testCase.title, steps: testCase.steps, testData: testCase.testData },
        failure,
        lastActions: traceActions,
      };
      const exploration = await this.planner.explore({
        label: 'healing planner',
        standards,
        environment,
        goal,
      });
      this.assertReachable(exploration.blockedStatus, environment.baseUrl);

      const stepInput = {
        currentScript: baseVersion.code,
        ...goal,
        explorationLog: exploration.steps,
        explorationSummary: exploration.summary,
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.testHealing, 'testHealing', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'script healer',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: healedScriptSchema,
      });

      const proposal = await this.prisma.healingProposal.create({
        data: {
          scriptId,
          runId,
          baseVersionId: baseVersion.id,
          proposedCode: output.code,
          rootCause: output.rootCause,
          fixSummary: output.fixSummary,
          confidence: output.confidence,
        },
        include: { baseVersion: true },
      });
      return toProposal(proposal);
    });
  }

  async proposals(projectId: string, scriptId: string): Promise<HealingProposal[]> {
    await this.findRow(projectId, scriptId);
    const rows = await this.prisma.healingProposal.findMany({
      where: { scriptId },
      include: { baseVersion: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toProposal);
  }

  async approveProposal(
    projectId: string,
    scriptId: string,
    proposalId: string,
  ): Promise<TestScriptDetail> {
    const proposal = await this.findPendingProposal(projectId, scriptId, proposalId);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.healingProposal.updateMany({
        where: { id: proposal.id, status: PENDING },
        data: { status: APPROVED },
      });
      if (claimed.count === 0) throw new BadRequestException(SCRIPT_MESSAGES.proposalClosed);
      await this.addVersion(
        scriptId,
        { code: proposal.proposedCode, source: 'healed', changeNote: proposal.fixSummary },
        tx,
      );
    });
    return this.get(projectId, scriptId);
  }

  async rejectProposal(
    projectId: string,
    scriptId: string,
    proposalId: string,
  ): Promise<HealingProposal> {
    const proposal = await this.findPendingProposal(projectId, scriptId, proposalId);
    const row = await this.prisma.healingProposal.update({
      where: { id: proposal.id },
      data: { status: 'rejected' },
      include: { baseVersion: true },
    });
    return toProposal(row);
  }

  private async addVersion(
    scriptId: string,
    version: NewVersion,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const latest = await client.testScriptVersion.findFirst({
      where: { scriptId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const created = await client.testScriptVersion.create({
      data: {
        scriptId,
        version: (latest?.version ?? 0) + 1,
        code: version.code,
        source: version.source,
        changeNote: version.changeNote,
        notes: version.notes ?? [],
        exploration: (version.exploration ?? []) as Prisma.InputJsonValue,
        skillVersionId: version.skillVersionId ?? null,
      },
    });
    await client.testScript.update({
      where: { id: scriptId },
      data: { currentVersionId: created.id },
    });
    return created;
  }

  private assertReachable(status: number | null, baseUrl: string): void {
    if (status !== null) {
      throw new UnprocessableEntityException(SCRIPT_MESSAGES.environmentBlocked(status, baseUrl));
    }
  }

  private async findRow(projectId: string, scriptId: string): Promise<ScriptRow> {
    const row = await this.prisma.testScript.findFirst({
      where: { id: scriptId, projectId },
      include: scriptInclude,
    });
    if (!row) throw new NotFoundException(SCRIPT_MESSAGES.notFound);
    return row;
  }

  private async findPendingProposal(projectId: string, scriptId: string, proposalId: string) {
    await this.findRow(projectId, scriptId);
    const proposal = await this.prisma.healingProposal.findFirst({
      where: { id: proposalId, scriptId },
    });
    if (!proposal) throw new NotFoundException(SCRIPT_MESSAGES.proposalNotFound);
    if (proposal.status !== PENDING) throw new BadRequestException(SCRIPT_MESSAGES.proposalClosed);
    return proposal;
  }
}
