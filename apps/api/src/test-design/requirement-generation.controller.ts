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
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  AI_MESSAGES,
  REQUIREMENT_MESSAGES,
  REQUIREMENTS_CONTROLLER_PATH,
  TEST_DESIGN_ENDPOINTS,
} from '@quality-intelligence/shared/tokens';
import {
  generateScenariosInputSchema,
  type LatestAnalysisResponse,
  type AiJob,
} from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AiJobDto } from '../ai-jobs/dto/ai-job.dto';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { GenerateScenariosDto, LatestAnalysisDto } from './dto/test-design.dto';
import { TestDesignService } from './test-design.service';
import { RequirePermission } from '../auth/permissions.guard';

@ApiTags(REQUIREMENTS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: REQUIREMENT_MESSAGES.notFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(REQUIREMENTS_CONTROLLER_PATH)
export class RequirementGenerationController {
  constructor(
    private readonly testDesign: TestDesignService,
    private readonly jobs: AiJobsService,
  ) {}

  @RequirePermission('requirements:view')
  @Get(`:requirementId/${TEST_DESIGN_ENDPOINTS.analysis}`)
  @ApiOperation({ summary: 'Get the latest AI analysis of a requirement' })
  @ApiResponse({ status: HttpStatus.OK, type: LatestAnalysisDto })
  async latestAnalysis(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<LatestAnalysisResponse> {
    return { analysis: await this.testDesign.latestAnalysis(projectId, requirementId) };
  }

  @RequirePermission('requirements:view', 'ai-workflows:execute')
  @Post(`:requirementId/${TEST_DESIGN_ENDPOINTS.analysis}`)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Run the requirement analysis skill' })
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: analysis' })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  analyze(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<AiJob> {
    return this.jobs.start(
      projectId,
      'analysis',
      () => this.testDesign.analyze(projectId, requirementId),
      { subjectId: requirementId },
    );
  }

  @RequirePermission('scenarios:create', 'ai-workflows:execute')
  @Post(`:requirementId/${TEST_DESIGN_ENDPOINTS.generateScenarios}`)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate draft test scenarios; replaces earlier AI drafts' })
  @ApiBody({ type: GenerateScenariosDto })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: scenarios' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: AI_MESSAGES.busy })
  generateScenarios(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
    @Body(new ZodValidationPipe(generateScenariosInputSchema))
    { refreshAnalysis }: z.output<typeof generateScenariosInputSchema>,
  ): Promise<AiJob> {
    return this.jobs.start(
      projectId,
      'scenarios',
      () => this.testDesign.generateScenarios(projectId, requirementId, refreshAnalysis),
      { subjectId: requirementId },
    );
  }
}
