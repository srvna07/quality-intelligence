import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ENVIRONMENTS_PATH_SEGMENT,
  PROJECT_MESSAGES,
  PROJECTS_CONTROLLER_PATH,
  PERMISSIONS,
} from '@quality-intelligence/shared/tokens';
import {
  environmentInputSchema,
  projectCreateSchema,
  projectInputSchema,
  type Environment,
  type EnvironmentData,
  type Project,
  type ProjectCreateData,
  type ProjectData,
} from '@quality-intelligence/shared/types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  EnvironmentDto,
  EnvironmentInputDto,
  ProjectCreateDto,
  ProjectDto,
  ProjectInputDto,
} from './dto/project.dto';
import { ProjectsService } from './projects.service';

@ApiTags(PROJECTS_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(PROJECTS_CONTROLLER_PATH)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @ApiOperation({ summary: 'List projects with their environments' })
  @ApiResponse({ status: HttpStatus.OK, type: [ProjectDto] })
  list(): Promise<Project[]> {
    return this.projects.list();
  }

  @RequirePermission(PERMISSIONS.projectsManage)
  @Post()
  @ApiOperation({ summary: 'Create a project' })
  @ApiBody({ type: ProjectCreateDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: ProjectDto })
  create(
    @Body(new ZodValidationPipe(projectCreateSchema)) data: ProjectCreateData,
  ): Promise<Project> {
    return this.projects.create(data);
  }

  @Get(':projectId')
  @ApiOperation({ summary: 'Get a project' })
  @ApiResponse({ status: HttpStatus.OK, type: ProjectDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: PROJECT_MESSAGES.projectNotFound })
  get(@Param('projectId', ParseUUIDPipe) projectId: string): Promise<Project> {
    return this.projects.get(projectId);
  }

  @RequirePermission(PERMISSIONS.projectsManage)
  @Patch(':projectId')
  @ApiOperation({ summary: 'Update a project' })
  @ApiBody({ type: ProjectInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: ProjectDto })
  update(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(projectInputSchema.partial())) data: Partial<ProjectData>,
  ): Promise<Project> {
    return this.projects.update(projectId, data);
  }

  @RequirePermission(PERMISSIONS.projectsManage)
  @Post(`:projectId/${ENVIRONMENTS_PATH_SEGMENT}`)
  @ApiOperation({ summary: 'Add an environment to a project' })
  @ApiBody({ type: EnvironmentInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: EnvironmentDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: PROJECT_MESSAGES.environmentExists })
  createEnvironment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(environmentInputSchema)) data: EnvironmentData,
  ): Promise<Environment> {
    return this.projects.createEnvironment(projectId, data);
  }

  @RequirePermission(PERMISSIONS.projectsManage)
  @Patch(`:projectId/${ENVIRONMENTS_PATH_SEGMENT}/:environmentId`)
  @ApiOperation({ summary: 'Update an environment' })
  @ApiBody({ type: EnvironmentInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: EnvironmentDto })
  updateEnvironment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('environmentId', ParseUUIDPipe) environmentId: string,
    @Body(new ZodValidationPipe(environmentInputSchema.partial()))
    data: Partial<EnvironmentData>,
  ): Promise<Environment> {
    return this.projects.updateEnvironment(projectId, environmentId, data);
  }

  @RequirePermission(PERMISSIONS.projectsDelete)
  @Delete(':projectId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a project with its environments and data' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Deleted' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: PROJECT_MESSAGES.projectNotFound })
  remove(@Param('projectId', ParseUUIDPipe) projectId: string): Promise<void> {
    return this.projects.remove(projectId);
  }

  @RequirePermission(PERMISSIONS.projectsDelete)
  @Delete(`:projectId/${ENVIRONMENTS_PATH_SEGMENT}/:environmentId`)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an environment' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Deleted' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: PROJECT_MESSAGES.environmentNotFound })
  removeEnvironment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('environmentId', ParseUUIDPipe) environmentId: string,
  ): Promise<void> {
    return this.projects.removeEnvironment(projectId, environmentId);
  }
}
