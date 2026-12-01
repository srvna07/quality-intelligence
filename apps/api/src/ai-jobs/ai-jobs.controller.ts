import { Controller, Get, HttpStatus, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AI_JOB_MESSAGES, AI_JOBS_CONTROLLER_PATH } from '@quality-intelligence/shared/tokens';
import type { AiJob } from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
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

  @Get(':jobId')
  @ApiOperation({ summary: 'Poll a long-running AI generation job' })
  @ApiResponse({ status: HttpStatus.OK, type: AiJobDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: AI_JOB_MESSAGES.notFound })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ): AiJob {
    return this.jobs.get(projectId, jobId);
  }
}
