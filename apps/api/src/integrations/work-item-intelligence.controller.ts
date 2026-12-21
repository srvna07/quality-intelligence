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
import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import {
  linkDefectInputSchema,
  raiseDefectInputSchema,
  type AiJob,
  type Defect,
  type DuplicateReport,
  type LatestAssessmentResponse,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { AiJobDto } from '../ai-jobs/dto/ai-job.dto';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { RequirementsService } from '../requirements/requirements.service';
import { WorkItemIntelligenceService } from './work-item-intelligence.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { DEFECT_SUBMIT_PERMISSION, RbacService } from '../rbac/rbac.service';
import type { TrackerAuthorizer } from './work-item-intelligence.service';

@ApiTags('work-item-intelligence')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller()
export class WorkItemIntelligenceController {
  constructor(
    private readonly intelligence: WorkItemIntelligenceService,
    private readonly jobs: AiJobsService,
    private readonly requirements: RequirementsService,
    private readonly rbac: RbacService,
  ) {}

  /** Sending a defect to a tracker needs that tracker's own submit permission. */
  private submitter(user: UserProfile, projectId: string): TrackerAuthorizer {
    return (provider) => this.rbac.assert(user, DEFECT_SUBMIT_PERMISSION[provider], projectId);
  }

  @RequirePermission('requirements:view')
  @Get('requirements/:requirementId/assessment')
  @ApiOperation({ summary: 'The latest AI risk and acceptance-criteria assessment of a work item' })
  async latest(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<LatestAssessmentResponse> {
    return { assessment: await this.intelligence.latestAssessment(projectId, requirementId) };
  }

  @RequirePermission('requirements:view', 'ai-agents:execute')
  @Post('requirements/:requirementId/assessment')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Assess risk, acceptance criteria, defect signals and root-cause hypotheses',
  })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: assessment' })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  async assess(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<AiJob> {
    await this.requirements.get(projectId, requirementId);
    return this.jobs.start(
      projectId,
      'assessment',
      () => this.intelligence.assess(projectId, requirementId),
      { subjectId: requirementId },
    );
  }

  @RequirePermission('defects:view', 'ai-agents:execute')
  @Post('defects/:defectId/duplicates')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Search the tracker and this project for bugs that report the same problem',
  })
  duplicates(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
    @Body(new ZodValidationPipe(raiseDefectInputSchema))
    { integrationId }: z.output<typeof raiseDefectInputSchema>,
  ): Promise<DuplicateReport> {
    return this.intelligence.findDuplicates(projectId, defectId, integrationId);
  }

  @RequirePermission('defects:approve')
  @Post('defects/:defectId/raise')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Raise an approved defect as a GitHub issue or Azure DevOps bug, linked to its source',
  })
  async raise(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
    @Body(new ZodValidationPipe(raiseDefectInputSchema))
    { integrationId }: z.output<typeof raiseDefectInputSchema>,
  ): Promise<Defect> {
    return this.intelligence.raise(
      projectId,
      defectId,
      integrationId,
      this.submitter(user, projectId),
    );
  }

  @RequirePermission('defects:edit')
  @Post('defects/:defectId/link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Link a defect to an existing tracker bug instead of raising a new one',
  })
  async link(
    @CurrentUser() user: UserProfile,
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('defectId', ParseUUIDPipe) defectId: string,
    @Body(new ZodValidationPipe(linkDefectInputSchema))
    { integrationId, externalNumber }: z.output<typeof linkDefectInputSchema>,
  ): Promise<Defect> {
    return this.intelligence.link(
      projectId,
      defectId,
      integrationId,
      externalNumber,
      this.submitter(user, projectId),
    );
  }
}
