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
import {
  AI_MESSAGES,
  TEST_CASES_CONTROLLER_PATH,
  TEST_DESIGN_ENDPOINTS,
} from '@quality-intelligence/shared/tokens';
import {
  reviewStatusInputSchema,
  testCaseInputSchema,
  testCaseListQuerySchema,
  type ReviewStatusInput,
  type TestCase,
  type TestCaseInput,
  type TestCaseListQuery,
} from '@quality-intelligence/shared/types';
import { RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { ReviewStatusDto, TestCaseDto, TestCaseInputDto } from './dto/test-design.dto';
import { TestDesignService } from './test-design.service';

@ApiTags(TEST_CASES_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: AI_MESSAGES.testCaseNotFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(TEST_CASES_CONTROLLER_PATH)
export class TestCasesController {
  constructor(private readonly testDesign: TestDesignService) {}

  @RequirePermission('test-cases:view')
  @Get()
  @ApiOperation({ summary: 'List test cases for the selected project' })
  @ApiResponse({ status: HttpStatus.OK, type: [TestCaseDto] })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(testCaseListQuerySchema)) query: TestCaseListQuery,
  ): Promise<TestCase[]> {
    return this.testDesign.listTestCases(projectId, query);
  }

  @RequirePermission('test-cases:view')
  @Get(':testCaseId')
  @ApiOperation({ summary: 'Get a test case' })
  @ApiResponse({ status: HttpStatus.OK, type: TestCaseDto })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('testCaseId', ParseUUIDPipe) testCaseId: string,
  ): Promise<TestCase> {
    return this.testDesign.getTestCase(projectId, testCaseId);
  }

  @RequirePermission('test-cases:edit')
  @Patch(':testCaseId')
  @ApiOperation({ summary: 'Edit a test case' })
  @ApiBody({ type: TestCaseInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: TestCaseDto })
  update(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('testCaseId', ParseUUIDPipe) testCaseId: string,
    @Body(new ZodValidationPipe(testCaseInputSchema.partial())) data: Partial<TestCaseInput>,
  ): Promise<TestCase> {
    return this.testDesign.updateTestCase(projectId, testCaseId, data);
  }

  @RequirePermission('test-cases:approve')
  @Post(`:testCaseId/${TEST_DESIGN_ENDPOINTS.status}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve, reject or reopen a test case' })
  @ApiBody({ type: ReviewStatusDto })
  @ApiResponse({ status: HttpStatus.OK, type: TestCaseDto })
  setStatus(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('testCaseId', ParseUUIDPipe) testCaseId: string,
    @Body(new ZodValidationPipe(reviewStatusInputSchema)) { status }: ReviewStatusInput,
  ): Promise<TestCase> {
    return this.testDesign.setTestCaseStatus(projectId, testCaseId, status);
  }
}
