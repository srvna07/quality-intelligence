import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AI_MESSAGES, QUALITY_CONTROLLER_PATH } from '@quality-intelligence/shared/tokens';
import {
  applyGapInputSchema,
  type AiJob,
  type ApplyGapInput,
  type LatestCoverageResponse,
  type LatestReviewResponse,
  type ApprovalQueue,
  type QualityInsights,
  type ReleaseReadiness,
  type TestScenario,
  type TraceabilityMatrix,
} from '@quality-intelligence/shared/types';
import { AiJobDto } from '../ai-jobs/dto/ai-job.dto';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { RequirementsService } from '../requirements/requirements.service';
import { TestDesignService } from '../test-design/test-design.service';
import { ApprovalsService } from './approvals.service';
import { CoverageService } from './coverage.service';
import { ReleaseReadinessService } from './release-readiness.service';
import { InsightsService } from './insights.service';
import { ReviewService } from './review.service';
import { TraceabilityService } from './traceability.service';
import { RequirePermission } from '../auth/permissions.guard';

@ApiTags(QUALITY_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(QUALITY_CONTROLLER_PATH)
export class QualityController {
  constructor(
    private readonly traceability: TraceabilityService,
    private readonly coverage: CoverageService,
    private readonly reviews: ReviewService,
    private readonly insights: InsightsService,
    private readonly jobs: AiJobsService,
    private readonly requirements: RequirementsService,
    private readonly testDesign: TestDesignService,
    private readonly readiness: ReleaseReadinessService,
    private readonly approvals: ApprovalsService,
  ) {}

  @RequirePermission('traceability:view')
  @Get('traceability')
  @ApiOperation({
    summary: 'Requirement-to-test traceability: scenarios, cases, scripts, last run and defects',
  })
  matrix(@ProjectContext() { projectId }: ProjectContextValue): Promise<TraceabilityMatrix> {
    return this.traceability.matrix(projectId);
  }

  @RequirePermission('traceability:view')
  @Get('requirements/:requirementId/coverage')
  @ApiOperation({ summary: 'The latest AI coverage analysis of a requirement' })
  async latestCoverage(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<LatestCoverageResponse> {
    return { report: await this.coverage.latest(projectId, requirementId) };
  }

  @RequirePermission('traceability:manage', 'ai-workflows:execute')
  @Post('requirements/:requirementId/coverage')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Run the coverage-analysis skill on a requirement' })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: report' })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  async analyzeCoverage(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<AiJob> {
    await this.requirements.get(projectId, requirementId);
    return this.jobs.start(
      projectId,
      'coverage',
      () => this.coverage.analyze(projectId, requirementId),
      { subjectId: requirementId },
    );
  }

  @RequirePermission('traceability:manage')
  @Post('requirements/:requirementId/coverage/apply-gap')
  @ApiOperation({ summary: 'Add a suggested gap scenario as a draft for review' })
  @ApiResponse({ status: HttpStatus.CREATED })
  applyGap(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
    @Body(new ZodValidationPipe(applyGapInputSchema)) { reportId, gapIndex }: ApplyGapInput,
  ): Promise<TestScenario> {
    return this.coverage.applyGap(projectId, requirementId, reportId, gapIndex);
  }

  @RequirePermission('test-cases:view')
  @Get('test-cases/:testCaseId/review')
  @ApiOperation({ summary: 'The latest AI quality review of a test case' })
  async latestReview(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('testCaseId', ParseUUIDPipe) testCaseId: string,
  ): Promise<LatestReviewResponse> {
    return { review: await this.reviews.latest(projectId, testCaseId) };
  }

  @RequirePermission('test-cases:view', 'ai-workflows:execute')
  @Post('test-cases/:testCaseId/review')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Run the test-case-review skill: score, issues and suggested fixes' })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: review' })
  async review(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('testCaseId', ParseUUIDPipe) testCaseId: string,
  ): Promise<AiJob> {
    await this.testDesign.getTestCase(projectId, testCaseId);
    return this.jobs.start(projectId, 'review', () => this.reviews.review(projectId, testCaseId), {
      subjectId: testCaseId,
    });
  }

  @RequirePermission('quality-insights:view')
  @Get('insights')
  @ApiOperation({ summary: 'Quality score, risks and review backlog, with the latest AI briefing' })
  getInsights(@ProjectContext() { projectId }: ProjectContextValue): Promise<QualityInsights> {
    return this.insights.get(projectId);
  }

  @RequirePermission('quality-insights:view', 'ai-workflows:execute')
  @Post('insights/summary')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate an AI quality briefing from the current metrics' })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: insights' })
  summarize(@ProjectContext() { projectId }: ProjectContextValue): Promise<AiJob> {
    return this.jobs.start(projectId, 'insights', () => this.insights.summarize(projectId));
  }

  @RequirePermission('reports:view')
  @Get('release-readiness')
  @ApiOperation({
    summary: 'Release readiness: deterministic gates and a risk-ranked regression list',
  })
  releaseReadiness(
    @ProjectContext() { projectId }: ProjectContextValue,
  ): Promise<ReleaseReadiness> {
    return this.readiness.assess(projectId);
  }

  @RequirePermission('test-cases:view')
  @Get('approvals')
  @ApiOperation({ summary: 'Everything waiting for a person: drafts, script fixes and defects' })
  approvalQueue(@ProjectContext() { projectId }: ProjectContextValue): Promise<ApprovalQueue> {
    return this.approvals.queue(projectId);
  }
}
