import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AI_MESSAGES, SKILL_SLUGS } from '@quality-intelligence/shared/tokens';
import {
  testCaseReviewOutputSchema,
  type TestCaseReview,
} from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { PrismaService } from '../prisma/prisma.service';
import { TestDesignService } from '../test-design/test-design.service';
import { splitCriteria } from './quality.util';

type ReviewRow = Prisma.TestCaseReviewGetPayload<object>;

const toReview = (row: ReviewRow): TestCaseReview => {
  const content = testCaseReviewOutputSchema.parse(row.content);
  return {
    id: row.id,
    testCaseId: row.testCaseId,
    score: row.score,
    verdict: content.verdict,
    content,
    createdAt: row.createdAt,
  };
};

/** AI quality review of a single test case before it is approved or automated. */
@Injectable()
export class ReviewService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly testDesign: TestDesignService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
  ) {}

  async latest(projectId: string, testCaseId: string): Promise<TestCaseReview | null> {
    await this.testDesign.getTestCase(projectId, testCaseId);
    const row = await this.prisma.testCaseReview.findFirst({
      where: { projectId, testCaseId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toReview(row) : null;
  }

  review(projectId: string, testCaseId: string): Promise<TestCaseReview> {
    return this.lock.run(`review:${testCaseId}`, async () => {
      const testCase = await this.testDesign.getTestCase(projectId, testCaseId);
      const scenario = await this.prisma.testScenario.findFirstOrThrow({
        where: { id: testCase.scenarioId, projectId },
        include: { requirement: { select: { title: true, acceptanceCriteria: true } } },
      });
      const stepInput = {
        testCase: {
          title: testCase.title,
          objective: testCase.objective,
          preconditions: testCase.preconditions,
          steps: testCase.steps.map((step, index) => ({ number: index + 1, ...step })),
          testData: testCase.testData,
          priority: testCase.priority,
          tags: testCase.tags,
        },
        scenario: {
          title: scenario.title,
          description: scenario.description,
          type: scenario.type,
          coveredCriteria: scenario.coveredCriteria,
        },
        requirement: {
          title: scenario.requirement.title,
          acceptanceCriteria: splitCriteria(scenario.requirement.acceptanceCriteria),
        },
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.testCaseReview, 'testCaseReview', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'test case review',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });
      const row = await this.prisma.testCaseReview.create({
        data: {
          projectId,
          testCaseId,
          score: output.score,
          verdict: output.verdict,
          content: output as unknown as Prisma.InputJsonValue,
          skillVersionId: prompt.skillVersionId,
        },
      });
      return toReview(row);
    });
  }
}
