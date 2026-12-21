import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AI_MESSAGES, SKILL_SLUGS, type ReviewStatus } from '@quality-intelligence/shared/tokens';
import type {
  RequirementAnalysis,
  ScenarioListQuery,
  TestCase,
  TestCaseInput,
  TestCaseListQuery,
  TestScenario,
  TestScenarioInput,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { RequirementsService } from '../requirements/requirements.service';
import {
  scenarioInclude,
  testCaseInclude,
  toAnalysis,
  toScenario,
  toTestCase,
} from './test-design.mappers';

const AI_ORIGIN = 'ai';
const DRAFT_STATUS = 'draft';
const APPROVED_STATUS = 'approved';

@Injectable()
export class TestDesignService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly requirements: RequirementsService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
  ) {}

  async latestAnalysis(
    projectId: string,
    requirementId: string,
  ): Promise<RequirementAnalysis | null> {
    await this.requirements.get(projectId, requirementId);
    const row = await this.prisma.requirementAnalysis.findFirst({
      where: { requirementId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toAnalysis(row) : null;
  }

  analyze(projectId: string, requirementId: string): Promise<RequirementAnalysis> {
    return this.lock.run(`analysis:${requirementId}`, () =>
      this.runAnalysis(projectId, requirementId),
    );
  }

  generateScenarios(
    projectId: string,
    requirementId: string,
    refreshAnalysis: boolean,
  ): Promise<TestScenario[]> {
    return this.lock.run(`scenarios:${requirementId}`, async () => {
      const requirement = await this.requirements.get(projectId, requirementId);
      const existing = refreshAnalysis ? null : await this.latestAnalysis(projectId, requirementId);
      const analysis = existing ?? (await this.runAnalysis(projectId, requirementId));
      const stepInput = {
        requirement: this.describeRequirement(requirement),
        analysis: analysis.content,
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.testScenarioDesign, 'testScenarios', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'test scenario design',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });

      await this.prisma.$transaction([
        this.prisma.testScenario.deleteMany({
          where: { projectId, requirementId, origin: AI_ORIGIN, status: DRAFT_STATUS },
        }),
        this.prisma.testScenario.createMany({
          data: output.scenarios.map((scenario) => ({
            ...scenario,
            projectId,
            requirementId,
            skillVersionId: prompt.skillVersionId,
          })),
        }),
      ]);
      return this.listScenarios(projectId, { requirementId });
    });
  }

  generateTestCases(projectId: string, scenarioId: string): Promise<TestCase[]> {
    return this.lock.run(`test-cases:${scenarioId}`, async () => {
      const scenario = await this.findScenario(projectId, scenarioId);
      if (scenario.status !== APPROVED_STATUS) {
        throw new BadRequestException(AI_MESSAGES.scenarioNotApproved);
      }
      const requirement = await this.requirements.get(projectId, scenario.requirementId);
      const analysis = await this.latestAnalysis(projectId, scenario.requirementId);
      const stepInput = {
        requirement: this.describeRequirement(requirement),
        analysis: analysis?.content ?? null,
        scenario: {
          title: scenario.title,
          description: scenario.description,
          type: scenario.type,
          priority: scenario.priority,
          preconditions: scenario.preconditions,
          coveredCriteria: scenario.coveredCriteria,
        },
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.testCaseGeneration, 'testCases', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'test case generation',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });

      await this.prisma.$transaction([
        this.prisma.testCase.deleteMany({
          where: { projectId, scenarioId, origin: AI_ORIGIN, status: DRAFT_STATUS },
        }),
        this.prisma.testCase.createMany({
          data: output.testCases.map((testCase) => ({
            ...testCase,
            projectId,
            scenarioId,
            skillVersionId: prompt.skillVersionId,
          })),
        }),
      ]);
      return this.listTestCases(projectId, { scenarioId });
    });
  }

  async listScenarios(projectId: string, query: ScenarioListQuery): Promise<TestScenario[]> {
    const rows = await this.prisma.testScenario.findMany({
      where: { projectId, requirementId: query.requirementId, status: query.status },
      include: scenarioInclude,
      orderBy: [{ requirementId: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toScenario);
  }

  async updateScenario(
    projectId: string,
    scenarioId: string,
    data: Partial<TestScenarioInput>,
  ): Promise<TestScenario> {
    await this.findScenario(projectId, scenarioId);
    const row = await this.prisma.testScenario.update({
      where: { id: scenarioId },
      data,
      include: scenarioInclude,
    });
    return toScenario(row);
  }

  async setScenarioStatus(
    projectId: string,
    scenarioId: string,
    status: ReviewStatus,
  ): Promise<TestScenario> {
    await this.findScenario(projectId, scenarioId);
    const row = await this.prisma.testScenario.update({
      where: { id: scenarioId },
      data: { status },
      include: scenarioInclude,
    });
    return toScenario(row);
  }

  async listTestCases(projectId: string, query: TestCaseListQuery): Promise<TestCase[]> {
    const where: Prisma.TestCaseWhereInput = {
      projectId,
      scenarioId: query.scenarioId,
      status: query.status,
      scenario: query.requirementId ? { requirementId: query.requirementId } : undefined,
    };
    const rows = await this.prisma.testCase.findMany({
      where,
      include: testCaseInclude,
      orderBy: [{ scenarioId: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toTestCase);
  }

  async getTestCase(projectId: string, testCaseId: string): Promise<TestCase> {
    const row = await this.prisma.testCase.findFirst({
      where: { id: testCaseId, projectId },
      include: testCaseInclude,
    });
    if (!row) throw new NotFoundException(AI_MESSAGES.testCaseNotFound);
    return toTestCase(row);
  }

  async updateTestCase(
    projectId: string,
    testCaseId: string,
    data: Partial<TestCaseInput>,
  ): Promise<TestCase> {
    await this.getTestCase(projectId, testCaseId);
    const row = await this.prisma.testCase.update({
      where: { id: testCaseId },
      data,
      include: testCaseInclude,
    });
    return toTestCase(row);
  }

  async setTestCaseStatus(
    projectId: string,
    testCaseId: string,
    status: ReviewStatus,
  ): Promise<TestCase> {
    await this.getTestCase(projectId, testCaseId);
    const row = await this.prisma.testCase.update({
      where: { id: testCaseId },
      data: { status },
      include: testCaseInclude,
    });
    return toTestCase(row);
  }

  private async runAnalysis(
    projectId: string,
    requirementId: string,
  ): Promise<RequirementAnalysis> {
    const requirement = await this.requirements.get(projectId, requirementId);
    const stepInput = { requirement: this.describeRequirement(requirement) };
    const prompt = await this.prompts.load(SKILL_SLUGS.requirementAnalysis, 'requirementAnalysis', {
      projectId,
      input: stepInput,
    });
    const content = await this.llm.generateJson({
      label: 'requirement analysis',
      system: prompt.system,
      prompt: buildInputPrompt(stepInput),
      schema: prompt.schema,
    });
    const row = await this.prisma.requirementAnalysis.create({
      data: { requirementId, content, skillVersionId: prompt.skillVersionId },
    });
    return toAnalysis(row);
  }

  private async findScenario(projectId: string, scenarioId: string) {
    const scenario = await this.prisma.testScenario.findFirst({
      where: { id: scenarioId, projectId },
    });
    if (!scenario) throw new NotFoundException(AI_MESSAGES.scenarioNotFound);
    return scenario;
  }

  private describeRequirement(requirement: {
    title: string;
    description: string;
    acceptanceCriteria: string;
    priority: string;
    tags: string[];
  }) {
    return {
      title: requirement.title,
      description: requirement.description,
      acceptanceCriteria: requirement.acceptanceCriteria,
      priority: requirement.priority,
      tags: requirement.tags,
    };
  }
}
