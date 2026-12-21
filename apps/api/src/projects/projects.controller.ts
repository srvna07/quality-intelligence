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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  ENVIRONMENTS_PATH_SEGMENT,
  PROJECT_MESSAGES,
  PROJECTS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembersInputSchema,
  environmentInputSchema,
  updateProjectMemberInputSchema,
  type AddProjectMembersInput,
  type ProjectAccess,
  type ProjectCandidate,
  type ProjectMember,
  type Role,
  type UpdateProjectMemberInput,
  type UserProfile,
  projectCreateSchema,
  projectInputSchema,
  type Environment,
  type EnvironmentData,
  type Project,
  type ProjectCreateData,
  type ProjectData,
} from '@quality-intelligence/shared/types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AnyMember, RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ProjectAccessService } from './project-access.service';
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
  constructor(
    private readonly projects: ProjectsService,
    private readonly access: ProjectAccessService,
  ) {}

  @Get()
  @AnyMember()
  @ApiOperation({ summary: 'List the projects you can open, with their environments' })
  @ApiResponse({ status: HttpStatus.OK, type: [ProjectDto] })
  async list(@CurrentUser() user: UserProfile): Promise<Project[]> {
    return this.projects.list(await this.access.accessibleProjectIds(user));
  }

  @RequirePermission('projects:create')
  @Post()
  @ApiOperation({ summary: 'Create a project' })
  @ApiBody({ type: ProjectCreateDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: ProjectDto })
  async create(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(projectCreateSchema)) data: ProjectCreateData,
  ): Promise<Project> {
    return this.projects.create(data, user.organization.id, user.id);
  }

  @RequirePermission('projects:view')
  @Get(':projectId')
  @ApiOperation({ summary: 'Get a project' })
  @ApiResponse({ status: HttpStatus.OK, type: ProjectDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: PROJECT_MESSAGES.projectNotFound })
  get(@Param('projectId', ParseUUIDPipe) projectId: string): Promise<Project> {
    return this.projects.get(projectId);
  }

  @RequirePermission('projects:view')
  @Get(':projectId/access')
  @ApiOperation({ summary: 'Your role and permissions in a project' })
  myAccess(
    @CurrentUser() user: UserProfile,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ): Promise<ProjectAccess> {
    return this.access.assertAccess(user, projectId);
  }

  @RequirePermission('projects:edit')
  @Patch(':projectId')
  @ApiOperation({ summary: 'Update a project' })
  @ApiBody({ type: ProjectInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: ProjectDto })
  async update(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(projectInputSchema.partial())) data: Partial<ProjectData>,
  ): Promise<Project> {
    return this.projects.update(projectId, data);
  }

  @RequirePermission('projects:manage-settings')
  @Post(`:projectId/${ENVIRONMENTS_PATH_SEGMENT}`)
  @ApiOperation({ summary: 'Add an environment to a project' })
  @ApiBody({ type: EnvironmentInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: EnvironmentDto })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: PROJECT_MESSAGES.environmentExists })
  async createEnvironment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(environmentInputSchema)) data: EnvironmentData,
  ): Promise<Environment> {
    return this.projects.createEnvironment(projectId, data);
  }

  @RequirePermission('projects:manage-settings')
  @Patch(`:projectId/${ENVIRONMENTS_PATH_SEGMENT}/:environmentId`)
  @ApiOperation({ summary: 'Update an environment' })
  @ApiBody({ type: EnvironmentInputDto })
  @ApiResponse({ status: HttpStatus.OK, type: EnvironmentDto })
  async updateEnvironment(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('environmentId', ParseUUIDPipe) environmentId: string,
    @Body(new ZodValidationPipe(environmentInputSchema.partial()))
    data: Partial<EnvironmentData>,
  ): Promise<Environment> {
    return this.projects.updateEnvironment(projectId, environmentId, data);
  }

  @RequirePermission('projects:delete')
  @Delete(':projectId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a project with its environments and data' })
  @ApiResponse({ status: HttpStatus.NO_CONTENT, description: 'Deleted' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: PROJECT_MESSAGES.projectNotFound })
  remove(@Param('projectId', ParseUUIDPipe) projectId: string): Promise<void> {
    return this.projects.remove(projectId);
  }

  @RequirePermission('projects:manage-settings')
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

  @RequirePermission('projects:view')
  @Get(':projectId/roles')
  @ApiOperation({ summary: 'Project roles that can be given in this project, with permissions' })
  roles(@CurrentUser() user: UserProfile): Promise<Role[]> {
    return this.access.projectRoles(user.organization.id);
  }

  @RequirePermission('projects:view')
  @Get(':projectId/members')
  @ApiOperation({ summary: 'List the members of a project with their project roles' })
  members(@Param('projectId', ParseUUIDPipe) projectId: string): Promise<ProjectMember[]> {
    return this.access.members(projectId);
  }

  @RequirePermission('projects:manage-members')
  @Get(':projectId/members/candidates')
  @ApiOperation({ summary: 'Active employees of the organisation who can be added' })
  memberCandidates(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query('search') search?: string,
  ): Promise<ProjectCandidate[]> {
    return this.access.candidates(projectId, typeof search === 'string' ? search : undefined);
  }

  @RequirePermission('projects:manage-members')
  @Post(':projectId/members')
  @ApiOperation({ summary: 'Add one or more employees to a project with a project role' })
  addMembers(
    @CurrentUser() user: UserProfile,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(addProjectMembersInputSchema)) input: AddProjectMembersInput,
  ): Promise<ProjectMember[]> {
    return this.access.addMembers(user, projectId, input.userIds, input.roleId);
  }

  @RequirePermission('projects:manage-members')
  @Patch(':projectId/members/:userId')
  @ApiOperation({ summary: "Change a member's project role" })
  changeMemberRole(
    @CurrentUser() user: UserProfile,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateProjectMemberInputSchema)) input: UpdateProjectMemberInput,
  ): Promise<ProjectMember[]> {
    return this.access.changeMemberRole(user, projectId, userId, input.roleId);
  }

  @RequirePermission('projects:manage-members')
  @Delete(':projectId/members/:userId')
  @ApiOperation({ summary: 'Remove an employee from a project' })
  removeMember(
    @CurrentUser() user: UserProfile,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<ProjectMember[]> {
    return this.access.removeMember(user, projectId, userId);
  }
}
