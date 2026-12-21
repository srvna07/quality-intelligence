import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { extname } from 'path';
import type { z } from 'zod';
import {
  RUN_MESSAGES,
  TEST_RUN_ENDPOINTS,
  TEST_RUNS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  createRunInputSchema,
  runListQuerySchema,
  type CreateRunInput,
  type TestRun,
  type TestRunDetail,
  type TestRunPage,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { CreateRunDto, TestRunDetailDto, TestRunDto, TestRunPageDto } from './dto/run.dto';
import { ARTIFACT_CONTENT_TYPES, DEFAULT_ARTIFACT_CONTENT_TYPE } from './runs.constants';
import { RunsService } from './runs.service';
import { RequirePermission } from '../auth/permissions.guard';

@ApiTags(TEST_RUNS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: RUN_MESSAGES.notFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(TEST_RUNS_CONTROLLER_PATH)
export class RunsController {
  constructor(private readonly runs: RunsService) {}

  @RequirePermission('test-runs:execute')
  @Post()
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Queue a run of a script against the selected environment' })
  @ApiBody({ type: CreateRunDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: TestRunDto })
  create(
    @ProjectContext() { projectId, environmentId }: ProjectContextValue,
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(createRunInputSchema)) { scriptId }: CreateRunInput,
  ): Promise<TestRun> {
    return this.runs.create(projectId, environmentId, scriptId, user.id);
  }

  @RequirePermission('test-runs:view')
  @Get()
  @ApiOperation({ summary: 'List runs, newest first, one page at a time' })
  @ApiResponse({ status: HttpStatus.OK, type: TestRunPageDto })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(runListQuerySchema)) query: z.output<typeof runListQuerySchema>,
  ): Promise<TestRunPage> {
    return this.runs.list(projectId, query);
  }

  @RequirePermission('test-runs:view')
  @Get(':runId')
  @ApiOperation({ summary: 'Get a run with its logs and steps' })
  @ApiResponse({ status: HttpStatus.OK, type: TestRunDetailDto })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<TestRunDetail> {
    return this.runs.get(projectId, runId);
  }

  @RequirePermission('test-runs:cancel')
  @Post(`:runId/${TEST_RUN_ENDPOINTS.stop}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop a queued or running run' })
  @ApiResponse({ status: HttpStatus.OK, type: TestRunDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: RUN_MESSAGES.notActive })
  stop(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('runId', ParseUUIDPipe) runId: string,
  ): Promise<TestRun> {
    return this.runs.stop(projectId, runId);
  }

  @RequirePermission('test-results:view')
  @Get(`:runId/${TEST_RUN_ENDPOINTS.artifacts}/:name`)
  @ApiOperation({ summary: 'Download a run artifact: trace, video or screenshot' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: RUN_MESSAGES.artifactNotFound })
  async artifact(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('name') name: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.runs.artifact(projectId, runId, name);
    res.setHeader(
      'Content-Type',
      ARTIFACT_CONTENT_TYPES[extname(file.name)] ?? DEFAULT_ARTIFACT_CONTENT_TYPE,
    );
    res.setHeader('Content-Disposition', `inline; filename="${file.name}"`);
    return new StreamableFile(createReadStream(file.path));
  }
}
