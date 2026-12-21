import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  AI_MESSAGES,
  TEST_DESIGN_ENDPOINTS,
  TEST_SCENARIOS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  reviewStatusInputSchema,
  scenarioListQuerySchema,
  testScenarioInputSchema,
  type ReviewStatusInput,
  type ScenarioListQuery,
  type TestScenario,
  type TestScenarioInput,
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
import { ReviewStatusDto, TestScenarioDto, TestScenarioInputDto } from './dto/test-design.dto';
import { TestDesignService } from './test-design.service';

@ApiTags(TEST_SCENARIOS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: AI_MESSAGES.scenarioNotFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(TEST_SCENARIOS_CONTROLLER_PATH)
export class TestScenariosController {
  constructor(
    private readonly testDesign: TestDesignService,
    private readonly jobs: AiJobsService,
  ) {}

  @RequirePermission('scenarios:view')
  @Get()
  @ApiOperation({ summary: 'List test scenarios for the selected project' })
  @ApiResponse({ status: HttpStatus.OK, type: [TestScenarioDto] })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(scenarioListQuerySchema)) query: ScenarioListQuery,
  ): Promise<TestScenario[]> {
    return this.testDesign.listScenarios(projectId, query);
  }

  @RequirePermission('scenarios:edit')
  @Patch(':scenarioId')
  @ApiOperation({ summary: 'Edit a test scenario' })
  @ApiBody({ type: TestScenarioInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: TestScenarioDto })
  update(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scenarioId', ParseUUIDPipe) scenarioId: string,
    @Body(new ZodValidationPipe(testScenarioInputSchema.partial()))
    data: Partial<TestScenarioInput>,
  ): Promise<TestScenario> {
    return this.testDesign.updateScenario(projectId, scenarioId, data);
  }

  @RequirePermission('scenarios:approve')
  @Post(`:scenarioId/${TEST_DESIGN_ENDPOINTS.status}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve, reject or reopen a test scenario' })
  @ApiBody({ type: ReviewStatusDto })
  @ApiResponse({ status: HttpStatus.OK, type: TestScenarioDto })
  setStatus(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scenarioId', ParseUUIDPipe) scenarioId: string,
    @Body(new ZodValidationPipe(reviewStatusInputSchema)) { status }: ReviewStatusInput,
  ): Promise<TestScenario> {
    return this.testDesign.setScenarioStatus(projectId, scenarioId, status);
  }

  @RequirePermission('test-cases:create', 'ai-workflows:execute')
  @Post(`:scenarioId/${TEST_DESIGN_ENDPOINTS.generateTestCases}`)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Generate draft test cases for an approved scenario' })
  @ApiResponse({ status: HttpStatus.ACCEPTED, type: AiJobDto, description: 'Result: test cases' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: AI_MESSAGES.scenarioNotApproved })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: AI_MESSAGES.busy })
  generateTestCases(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('scenarioId', ParseUUIDPipe) scenarioId: string,
  ): Promise<AiJob> {
    return this.jobs.start(
      projectId,
      'testCases',
      () => this.testDesign.generateTestCases(projectId, scenarioId),
      { subjectId: scenarioId },
    );
  }
}
