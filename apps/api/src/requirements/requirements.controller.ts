import {
  Body,
  Controller,
  Get,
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
  PROJECT_MESSAGES,
  REQUIREMENT_MESSAGES,
  REQUIREMENTS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  requirementInputSchema,
  requirementListQuerySchema,
  type Requirement,
  type RequirementData,
  type RequirementListQuery,
} from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ProjectContext,
  ProjectContextGuard,
  type ProjectContextValue,
} from '../projects/project-context';
import { RequirementDto, RequirementInputDto } from './dto/requirement.dto';
import { RequirementsService } from './requirements.service';
import { RequirePermission } from '../auth/permissions.guard';

@ApiTags(REQUIREMENTS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.BAD_REQUEST, description: PROJECT_MESSAGES.contextMissing })
@UseGuards(JwtAuthGuard, ProjectContextGuard)
@Controller(REQUIREMENTS_CONTROLLER_PATH)
export class RequirementsController {
  constructor(private readonly requirements: RequirementsService) {}

  @RequirePermission('requirements:view')
  @Get()
  @ApiOperation({ summary: 'List requirements for the selected project' })
  @ApiResponse({ status: HttpStatus.OK, type: [RequirementDto] })
  list(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Query(new ZodValidationPipe(requirementListQuerySchema)) query: RequirementListQuery,
  ): Promise<Requirement[]> {
    return this.requirements.list(projectId, query);
  }

  @RequirePermission('requirements:create')
  @Post()
  @ApiOperation({ summary: 'Add a requirement manually' })
  @ApiBody({ type: RequirementInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: RequirementDto })
  create(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Body(new ZodValidationPipe(requirementInputSchema)) data: RequirementData,
  ): Promise<Requirement> {
    return this.requirements.create(projectId, data);
  }

  @RequirePermission('requirements:view')
  @Get(':requirementId')
  @ApiOperation({ summary: 'Get a requirement' })
  @ApiResponse({ status: HttpStatus.OK, type: RequirementDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: REQUIREMENT_MESSAGES.notFound })
  get(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
  ): Promise<Requirement> {
    return this.requirements.get(projectId, requirementId);
  }

  @RequirePermission('requirements:edit')
  @Patch(':requirementId')
  @ApiOperation({ summary: 'Edit a requirement' })
  @ApiBody({ type: RequirementInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: RequirementDto })
  update(
    @ProjectContext() { projectId }: ProjectContextValue,
    @Param('requirementId', ParseUUIDPipe) requirementId: string,
    @Body(new ZodValidationPipe(requirementInputSchema.partial())) data: Partial<RequirementData>,
  ): Promise<Requirement> {
    return this.requirements.update(projectId, requirementId, data);
  }
}
