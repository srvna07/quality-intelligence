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
import type { z } from 'zod';
import {
  AI_MESSAGES,
  QUALITY_MESSAGES,
  TEST_RUNS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  startInvestigationInputSchema,
  type AiJob,
  type LatestInvestigationResponse,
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
import { InvestigationService } from './investigation.service';
import { RequirePermission } from '../auth/permissions.guard';

const INVESTIGATION = 'investigation';

@ApiTags(TEST_RUNS_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(TEST_RUNS_CONTROLLER_PATH)
export class InvestigationController {
  constructor(
    private readonly investigations: InvestigationService,
    private readonly jobs: AiJobsService,
  ) {}

  @RequirePermission('test-results:view')
  @Get(`:runId/${INVESTIGATION}`)
  @ApiOperation({ summary: 'The latest AI failure investigation of a run' })
  getLatest(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<LatestInvestigationResponse> {
    return this.investigations.latest(projectId, runId).then((analysis) => ({ analysis }));
  }

  @RequirePermission('test-results:view', 'ai-agents:execute')
  @Post(`:runId/${INVESTIGATION}`)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary:
      'Start the failure-investigation agent: triage, then draft a script fix or a defect for review',
  })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: analysis' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: QUALITY_MESSAGES.runNotFailed })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  async start(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body(new ZodValidationPipe(startInvestigationInputSchema))
    { allowHealing }: z.output<typeof startInvestigationInputSchema>,
  ): Promise<AiJob> {
    await this.investigations.assertInvestigable(projectId, runId);
    return this.jobs.start(
      projectId,
      'investigation',
      () => this.investigations.investigate(projectId, runId, allowHealing),
      { subjectId: runId },
    );
  }
}
