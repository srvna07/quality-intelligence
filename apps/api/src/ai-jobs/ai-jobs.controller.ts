import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { AI_JOB_MESSAGES, AI_JOBS_CONTROLLER_PATH } from '@quality-intelligence/shared/tokens';
import {
  aiBudgetInputSchema,
  aiJobListQuerySchema,
  type AiBudget,
  type AiBudgetInput,
  type AiJob,
  type AiJobPage,
} from '@quality-intelligence/shared/types';
import { RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { AiJobsService } from './ai-jobs.service';
import { AiJobDto } from './dto/ai-job.dto';

@ApiTags(AI_JOBS_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(AI_JOBS_CONTROLLER_PATH)
export class AiJobsController {
  constructor(private readonly jobs: AiJobsService) {}

  @RequirePermission('ai-activity:view')
  @Get()
  @ApiOperation({ summary: 'AI activity: jobs in this project with model, token use and outcome' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'One page of jobs, newest first, with totals',
  })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(aiJobListQuerySchema))
    query: z.output<typeof aiJobListQuerySchema>,
  ): Promise<AiJobPage> {
    return this.jobs.list(projectId, query);
  }

  @RequirePermission('ai-activity:view')
  @Get('budget')
  @ApiOperation({ summary: "This project's monthly AI token budget and use" })
  budget(@ProjectContext() { projectId }: ProjectContextValue): Promise<AiBudget> {
    return this.jobs.budget(projectId);
  }

  @RequirePermission('ai-configuration:manage')
  @Put('budget')
  @ApiOperation({ summary: "Set this project's monthly AI token budget (null uses the default)" })
  setBudget(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(aiBudgetInputSchema)) input: AiBudgetInput,
  ): Promise<AiBudget> {
    return this.jobs.setBudget(projectId, input.monthlyTokenLimit);
  }

  @RequirePermission('ai-activity:view')
  @Get(':jobId')
  @ApiOperation({ summary: 'Poll a long-running AI job' })
  @ApiResponse({ status: HttpStatus.OK, type: AiJobDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: AI_JOB_MESSAGES.notFound })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ): Promise<AiJob> {
    return this.jobs.get(projectId, jobId);
  }
}
