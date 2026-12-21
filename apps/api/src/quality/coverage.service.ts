import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AI_MESSAGES, QUALITY_MESSAGES, SKILL_SLUGS } from '@quality-intelligence/shared/tokens';
import {
  coverageAnalysisOutputSchema,
  type CoverageReport,
  type TestScenario,
} from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { PrismaService } from '../prisma/prisma.service';
import { RequirementsService } from '../requirements/requirements.service';
import { TestDesignService } from '../test-design/test-design.service';
import { splitCriteria } from './quality.util';

type ReportRow = Prisma.CoverageReportGetPayload<object>;

const toReport = (row: ReportRow): CoverageReport => ({
  id: row.id,
  requirementId: row.requirementId,
  score: row.score,
  content: coverageAnalysisOutputSchema.parse(row.content),
  createdAt: row.createdAt,
});

/** AI coverage-gap analysis of one requirement against its scenarios and test cases. */
@Injectable()
export class CoverageService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly requirements: RequirementsService,
    private readonly testDesign: TestDesignService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
  ) {}

  async latest(projectId: string, requirementId: string): Promise<CoverageReport | null> {
    await this.requirements.get(projectId, requirementId);
    const row = await this.prisma.coverageReport.findFirst({
      where: { projectId, requirementId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toReport(row) : null;
  }

  analyze(projectId: string, requirementId: string): Promise<CoverageReport> {
    return this.lock.run(`coverage:${requirementId}`, async () => {
      const requirement = await this.requirements.get(projectId, requirementId);
      const [analysis, scenarios] = await Promise.all([
        this.testDesign.latestAnalysis(projectId, requirementId),
        this.testDesign.listScenarios(projectId, { requirementId }),
      ]);
      const stepInput = {
        requirement: {
          title: requirement.title,
          description: requirement.description,
          acceptanceCriteria: splitCriteria(requirement.acceptanceCriteria),
          priority: requirement.priority,
        },
        analysis: analysis?.content ?? null,
        scenarios: scenarios.map((scenario: TestScenario) => ({
          title: scenario.title,
          type: scenario.type,
          priority: scenario.priority,
          status: scenario.status,
          coveredCriteria: scenario.coveredCriteria,
          testCases: scenario.testCaseCount,
        })),
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.coverageAnalysis, 'coverageAnalysis', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'coverage analysis',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });
      const row = await this.prisma.coverageReport.create({
        data: {
          projectId,
          requirementId,
          score: output.coverageScore,
          content: output as unknown as Prisma.InputJsonValue,
          skillVersionId: prompt.skillVersionId,
        },
      });
      return toReport(row);
    });
  }

  /** Turns one suggested gap scenario into a draft scenario for review. */
  async applyGap(
    projectId: string,
    requirementId: string,
    reportId: string,
    gapIndex: number,
  ): Promise<TestScenario> {
    await this.requirements.get(projectId, requirementId);
    const row = await this.prisma.coverageReport.findFirst({
      where: { id: reportId, projectId, requirementId },
    });
    if (!row) throw new NotFoundException(QUALITY_MESSAGES.coverageNotFound);
    const gap = toReport(row).content.gaps[gapIndex];
    if (!gap) throw new NotFoundException(QUALITY_MESSAGES.gapNotFound);
    const scenario = await this.prisma.testScenario.create({
      data: {
        ...gap.suggestedScenario,
        projectId,
        requirementId,
        origin: 'ai',
        status: 'draft',
        skillVersionId: row.skillVersionId,
      },
    });
    const [created] = await this.testDesign
      .listScenarios(projectId, { requirementId })
      .then((items) => items.filter((item) => item.id === scenario.id));
    return created;
  }
}
