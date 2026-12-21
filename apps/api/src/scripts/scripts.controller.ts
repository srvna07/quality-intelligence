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
  SCRIPT_MESSAGES,
  TEST_SCRIPT_ENDPOINTS,
  TEST_SCRIPTS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  generateScriptInputSchema,
  healScriptInputSchema,
  scriptVersionInputSchema,
  type GenerateScriptInput,
  type HealingProposal,
  type HealScriptInput,
  type ScriptVersionData,
  type TestScriptDetail,
  type TestScriptSummary,
  type TestScriptVersion,
  type AiJob,
} from '@quality-intelligence/shared/types';
import { RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AiJobDto } from '../ai-jobs/dto/ai-job.dto';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import {
  GenerateScriptDto,
  HealingProposalDto,
  HealScriptDto,
  ScriptVersionInputDto,
  TestScriptDetailDto,
  TestScriptSummaryDto,
  TestScriptVersionDto,
} from './dto/script.dto';
import { ScriptsService } from './scripts.service';

const { healing, approve, reject } = TEST_SCRIPT_ENDPOINTS;

@ApiTags(TEST_SCRIPTS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: SCRIPT_MESSAGES.notFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(TEST_SCRIPTS_CONTROLLER_PATH)
export class ScriptsController {
  constructor(
    private readonly scripts: ScriptsService,
    private readonly jobs: AiJobsService,
  ) {}

  @RequirePermission('test-scripts:view')
  @Get()
  @ApiOperation({ summary: 'List test scripts for the selected project' })
  @ApiResponse({ status: HttpStatus.OK, type: [TestScriptSummaryDto] })
  list(@ProjectContext() { projectId }: ProjectContextValue): Promise<TestScriptSummary[]> {
    return this.scripts.list(projectId);
  }

  @RequirePermission('test-scripts:create', 'ai-workflows:execute')
  @Post(TEST_SCRIPT_ENDPOINTS.generate)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Explore the selected environment with Playwright MCP and write a pytest script',
  })
  @ApiBody({ type: GenerateScriptDto })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: script' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: SCRIPT_MESSAGES.testCaseNotApproved })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  generate(
    @ProjectContext() { projectId, environmentId }: ProjectContextValue,
    @Body(new ZodValidationPipe(generateScriptInputSchema)) { testCaseId }: GenerateScriptInput,
  ): Promise<AiJob> {
    return this.jobs.start(
      projectId,
      'script',
      () => this.scripts.generate(projectId, environmentId, testCaseId),
      { subjectId: testCaseId },
    );
  }

  @RequirePermission('test-scripts:view')
  @Get(':scriptId')
  @ApiOperation({ summary: 'Get a script with its current code' })
  @ApiResponse({ status: HttpStatus.OK, type: TestScriptDetailDto })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
  ): Promise<TestScriptDetail> {
    return this.scripts.get(projectId, scriptId);
  }

  @RequirePermission('test-scripts:view')
  @Get(`:scriptId/${TEST_SCRIPT_ENDPOINTS.versions}`)
  @ApiOperation({ summary: 'List script versions, newest first' })
  @ApiResponse({ status: HttpStatus.OK, type: [TestScriptVersionDto] })
  versions(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
  ): Promise<TestScriptVersion[]> {
    return this.scripts.versions(projectId, scriptId);
  }

  @RequirePermission('test-scripts:edit')
  @Post(`:scriptId/${TEST_SCRIPT_ENDPOINTS.versions}`)
  @ApiOperation({ summary: 'Save a manual edit as a new version' })
  @ApiBody({ type: ScriptVersionInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: TestScriptDetailDto })
  saveVersion(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
    @Body(new ZodValidationPipe(scriptVersionInputSchema)) data: ScriptVersionData,
  ): Promise<TestScriptDetail> {
    return this.scripts.saveVersion(projectId, scriptId, data);
  }

  @RequirePermission('test-scripts:edit', 'ai-workflows:execute')
  @Post(`:scriptId/${TEST_SCRIPT_ENDPOINTS.heal}`)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Propose a fix for a failed run, for human approval' })
  @ApiBody({ type: HealScriptDto })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: proposal' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: SCRIPT_MESSAGES.runNotFailed })
  heal(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
    @Body(new ZodValidationPipe(healScriptInputSchema)) { runId }: HealScriptInput,
  ): Promise<AiJob> {
    return this.jobs.start(
      projectId,
      'healing',
      () => this.scripts.heal(projectId, scriptId, runId),
      { subjectId: runId },
    );
  }

  @RequirePermission('test-scripts:view')
  @Get(`:scriptId/${healing}`)
  @ApiOperation({ summary: 'List healing proposals for a script' })
  @ApiResponse({ status: HttpStatus.OK, type: [HealingProposalDto] })
  proposals(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
  ): Promise<HealingProposal[]> {
    return this.scripts.proposals(projectId, scriptId);
  }

  @RequirePermission('test-scripts:approve')
  @Post(`:scriptId/${healing}/:proposalId/${approve}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Apply a healing proposal as a new script version' })
  @ApiResponse({ status: HttpStatus.OK, type: TestScriptDetailDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: SCRIPT_MESSAGES.proposalClosed })
  approve(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
  ): Promise<TestScriptDetail> {
    return this.scripts.approveProposal(projectId, scriptId, proposalId);
  }

  @RequirePermission('test-scripts:approve')
  @Post(`:scriptId/${healing}/:proposalId/${reject}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a healing proposal' })
  @ApiResponse({ status: HttpStatus.OK, type: HealingProposalDto })
  reject(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scriptId', ParseUUIDPipe) scriptId: string,
    @Param('proposalId', ParseUUIDPipe) proposalId: string,
  ): Promise<HealingProposal> {
    return this.scripts.rejectProposal(projectId, scriptId, proposalId);
  }
}
