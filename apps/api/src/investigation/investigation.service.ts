import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { existsSync } from 'fs';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  AI_MESSAGES,
  FLAKY_LOOKBACK_RUNS,
  QUALITY_MESSAGES,
  RUN_MESSAGES,
  SKILL_SLUGS,
} from '@quality-intelligence/shared/tokens';
import {
  investigationTraceStepSchema,
  runFailureSchema,
  runStepSchema,
  testStepSchema,
  type FailureAnalysis,
} from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { currentUserId } from '../common/logging/request-context';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { runArtifactPath, TRACE_ARTIFACT_NAME } from '../common/utils/run-artifacts';
import { DefectsService } from '../defects/defects.service';
import { PrismaService } from '../prisma/prisma.service';
import { flakinessScore, splitCriteria } from '../quality/quality.util';
import { ScriptsService } from '../scripts/scripts.service';
import { readTraceActions } from '../scripts/trace-reader';
import {
  buildInvestigationGraph,
  type InvestigationEvidence,
  type InvestigationInput,
  type InvestigationTools,
} from './investigation.graph';

const INVESTIGABLE = ['failed', 'error'] as const;
const LOG_TAIL_CHARS = 4000;
const traceSchema = z.array(investigationTraceStepSchema);

type AnalysisRow = Prisma.FailureAnalysisGetPayload<object>;

const toAnalysis = (row: AnalysisRow): FailureAnalysis => ({
  id: row.id,
  runId: row.runId,
  category: row.category,
  confidence: row.confidence,
  rootCause: row.rootCause,
  summary: row.summary,
  evidence: row.evidence,
  recommendations: row.recommendations,
  flakinessScore: row.flakinessScore,
  trace: traceSchema.catch([]).parse(row.trace),
  defectId: row.defectId,
  proposalId: row.proposalId,
  createdAt: row.createdAt,
});

/**
 * Runs the LangGraph failure-investigation agent for a failed run and stores what it found.
 * The graph decides the path; this service supplies its tools: evidence from the database
 * and run artifacts, the failure-triage and defect-report skills, and script healing.
 */
@Injectable()
export class InvestigationService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
    private readonly scripts: ScriptsService,
    private readonly defects: DefectsService,
  ) {}

  async latest(projectId: string, runId: string): Promise<FailureAnalysis | null> {
    await this.findRun(projectId, runId);
    const row = await this.prisma.failureAnalysis.findFirst({
      where: { projectId, runId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toAnalysis(row) : null;
  }

  /** Checks the run can be investigated; called before the job starts so errors are immediate. */
  async assertInvestigable(projectId: string, runId: string): Promise<void> {
    const run = await this.findRun(projectId, runId);
    if (!(INVESTIGABLE as readonly string[]).includes(run.status)) {
      throw new BadRequestException(QUALITY_MESSAGES.runNotFailed);
    }
    this.llm.assertConfigured();
  }

  investigate(projectId: string, runId: string, allowHealing: boolean): Promise<FailureAnalysis> {
    return this.lock.run(`investigate:${runId}`, async () => {
      await this.assertInvestigable(projectId, runId);
      const userId = currentUserId();
      const graph = buildInvestigationGraph(this.tools(userId, projectId));
      const state = await graph.invoke({ input: { projectId, runId, allowHealing } });
      const triage = state.triage;
      const evidence = state.evidence;
      if (!triage || !evidence) throw new BadRequestException(AI_MESSAGES.failed);

      const row = await this.prisma.failureAnalysis.create({
        data: {
          projectId,
          runId,
          category: triage.category,
          confidence: triage.confidence,
          rootCause: triage.rootCause,
          summary: triage.summary,
          evidence: triage.evidence,
          recommendations: [...new Set(state.recommendations)],
          flakinessScore: evidence.flakinessScore,
          trace: state.trace as unknown as Prisma.InputJsonValue,
          defectId: state.defectId,
          proposalId: state.proposalId,
          createdById: userId,
        },
      });
      return toAnalysis(row);
    });
  }

  private tools(userId: string | null, projectId: string): InvestigationTools {
    return {
      gatherEvidence: (input) => this.gatherEvidence(input),
      triage: async (evidence) => {
        const stepInput = { ...evidence };
        const prompt = await this.prompts.load(SKILL_SLUGS.failureTriage, 'failureTriage', {
          projectId,
          input: stepInput,
        });
        return this.llm.generateJson({
          label: 'failure triage',
          system: prompt.system,
          prompt: buildInputPrompt(stepInput),
          schema: prompt.schema,
        });
      },
      proposeFix: async (input) => {
        const run = await this.findRun(input.projectId, input.runId);
        const proposal = await this.scripts.heal(input.projectId, run.scriptId, input.runId);
        return { proposalId: proposal.id };
      },
      draftDefect: async (input, evidence, triage) => {
        const stepInput = {
          requirement: evidence.requirement,
          testCase: evidence.testCase,
          failure: evidence.failure,
          errorMessage: evidence.errorMessage,
          steps: evidence.steps,
          triage,
          environmentBaseUrl: evidence.environmentBaseUrl,
        };
        const prompt = await this.prompts.load(SKILL_SLUGS.defectReport, 'defectReport', {
          projectId: input.projectId,
          input: stepInput,
        });
        const report = await this.llm.generateJson({
          label: 'defect report',
          system: prompt.system,
          prompt: buildInputPrompt(stepInput),
          schema: prompt.schema,
        });
        const defect = await this.defects.createDraft(input.projectId, {
          ...report,
          runId: input.runId,
          testCaseId: evidence.testCase.id,
          requirementId: evidence.requirement?.id ?? null,
          createdById: userId,
        });
        return { defectId: defect.id, title: defect.title };
      },
    };
  }

  private async gatherEvidence(input: InvestigationInput): Promise<InvestigationEvidence> {
    const run = await this.prisma.testRun.findFirstOrThrow({
      where: { id: input.runId, projectId: input.projectId },
      include: {
        environment: { select: { baseUrl: true } },
        scriptVersion: { select: { code: true } },
        script: {
          select: {
            testCase: {
              select: {
                id: true,
                title: true,
                steps: true,
                scenario: {
                  select: {
                    requirement: { select: { id: true, title: true, acceptanceCriteria: true } },
                  },
                },
              },
            },
          },
        },
      },
    });
    const history = await this.prisma.testRun.findMany({
      where: {
        scriptId: run.scriptId,
        status: { in: ['passed', 'failed', 'error'] },
        createdAt: { lte: run.createdAt },
      },
      orderBy: { createdAt: 'desc' },
      take: FLAKY_LOOKBACK_RUNS,
      select: { status: true },
    });
    const chronological = history.map((item) => item.status).reverse();
    const tracePath = runArtifactPath(run.id, TRACE_ARTIFACT_NAME);
    const lastActions = existsSync(tracePath) ? await readTraceActions(tracePath) : [];
    const testCase = run.script.testCase;
    const requirement = testCase.scenario.requirement;

    return {
      runStatus: run.status === 'error' ? 'error' : 'failed',
      testCase: {
        id: testCase.id,
        title: testCase.title,
        steps: z.array(testStepSchema).catch([]).parse(testCase.steps),
      },
      requirement: {
        id: requirement.id,
        title: requirement.title,
        acceptanceCriteria: splitCriteria(requirement.acceptanceCriteria),
      },
      scriptCode: run.scriptVersion.code,
      failure: runFailureSchema.nullable().catch(null).parse(run.failure),
      errorMessage: run.errorMessage,
      steps: z.array(runStepSchema).catch([]).parse(run.steps),
      logTail: run.logs.slice(-LOG_TAIL_CHARS),
      lastActions,
      recentOutcomes: chronological,
      flakinessScore: flakinessScore(chronological),
      environmentBaseUrl: run.environment.baseUrl,
    };
  }

  private async findRun(projectId: string, runId: string) {
    const run = await this.prisma.testRun.findFirst({
      where: { id: runId, projectId },
      select: { id: true, status: true, scriptId: true },
    });
    if (!run) throw new NotFoundException(RUN_MESSAGES.notFound);
    return run;
  }
}
