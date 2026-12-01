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
  type RequirementAnalysis,
  type TestScenario,
} from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import {
  GenerateScenariosDto,
  LatestAnalysisDto,
  RequirementAnalysisDto,
  TestScenarioDto,
} from './dto/test-design.dto';
import { TestDesignService } from './test-design.service';

@ApiTags(REQUIREMENTS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: REQUIREMENT_MESSAGES.notFound })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(REQUIREMENTS_CONTROLLER_PATH)
export class RequirementGenerationController {
  constructor(private readonly testDesign: TestDesignService) {}

  @Get(`:requirementId/${TEST_DESIGN_ENDPOINTS.analysis}`)
  @ApiOperation({ summary: 'Get the latest AI analysis of a requirement' })
  @ApiResponse({ status: HttpStatus.OK, type: LatestAnalysisDto })
  async latestAnalysis(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<LatestAnalysisResponse> {
    return { analysis: await this.testDesign.latestAnalysis(projectId, requirementId) };
  }

  @Post(`:requirementId/${TEST_DESIGN_ENDPOINTS.analysis}`)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Run the requirement analysis skill' })
  @ApiResponse({ status: HttpStatus.CREATED, type: RequirementAnalysisDto })
  @ApiResponse({ status: HttpStatus.SERVICE_UNAVAILABLE, description: AI_MESSAGES.notConfigured })
  @ApiResponse({ status: HttpStatus.BAD_GATEWAY, description: AI_MESSAGES.failed })
  analyze(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<RequirementAnalysis> {
    return this.testDesign.analyze(projectId, requirementId);
  }

  @Post(`:requirementId/${TEST_DESIGN_ENDPOINTS.generateScenarios}`)
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate draft test scenarios; replaces earlier AI drafts' })
  @ApiBody({ type: GenerateScenariosDto })
  @ApiResponse({ status: HttpStatus.OK, type: [TestScenarioDto] })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: AI_MESSAGES.busy })
  generateScenarios(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
    @Body(new ZodValidationPipe(generateScenariosInputSchema))
    { refreshAnalysis }: z.output<typeof generateScenariosInputSchema>,
  ): Promise<TestScenario[]> {
    return this.testDesign.generateScenarios(projectId, requirementId, refreshAnalysis);
  }
}
