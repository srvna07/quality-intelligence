import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import {
  PROJECT_CONTEXT_HEADERS,
  PROJECT_MESSAGES,
  SKILL_ENDPOINTS,
  SKILL_MESSAGES,
  SKILLS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  skillCreateInputSchema,
  skillReviewInputSchema,
  skillRollbackSchema,
  skillRouteRequestSchema,
  skillVersionInputSchema,
  type SkillCreateData,
  type SkillDashboard,
  type SkillDetail,
  type SkillExport,
  type SkillLibraryEvaluation,
  type SkillQuality,
  type SkillRollbackInput,
  type SkillRouteResult,
  type SkillSummary,
  type SkillToolAvailability,
  type SkillUsage,
  type SkillVersion,
  type SkillVersionData,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ProjectAccessService } from '../projects/project-access.service';
import {
  SkillCreateDto,
  SkillDetailDto,
  SkillReviewDto,
  SkillRollbackDto,
  SkillRouteRequestDto,
  SkillSummaryDto,
  SkillToolAvailabilityDto,
  SkillVersionDto,
  SkillVersionInputDto,
} from './dto/skill.dto';
import { SkillToolsService } from './skill-tools.service';
import { SkillsService, type SkillViewer } from './skills.service';

const projectHeader = z.string().uuid();

/**
 * Skills are shared across the platform, plus project skills visible to that project's members.
 * The selected project comes from the usual project header and is access-checked here.
 */
@ApiTags(SKILLS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: SKILL_MESSAGES.notFound })
@UseGuards(JwtAuthGuard)
@Controller(SKILLS_CONTROLLER_PATH)
export class SkillsController {
  constructor(
    private readonly skills: SkillsService,
    private readonly tools: SkillToolsService,
    private readonly access: ProjectAccessService,
  ) {}

  @RequirePermission('skills:view')
  @Get()
  @ApiOperation({ summary: 'List shared skills and the selected project’s skills' })
  @ApiResponse({ status: HttpStatus.OK, type: [SkillSummaryDto] })
  async list(@CurrentUser() user: UserProfile, @Req() request: Request): Promise<SkillSummary[]> {
    return this.skills.list(await this.viewer(user, request));
  }

  @RequirePermission('skills:view')
  @Get(SKILL_ENDPOINTS.dashboard)
  @ApiOperation({ summary: 'Counts, usage and the skills that need attention' })
  async dashboard(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
  ): Promise<SkillDashboard> {
    return this.skills.dashboard(await this.viewer(user, request));
  }

  @RequirePermission('skills:view')
  @Get(SKILL_ENDPOINTS.tools)
  @ApiOperation({ summary: 'Testing tools skills can use, and whether each is available' })
  @ApiResponse({ status: HttpStatus.OK, type: [SkillToolAvailabilityDto] })
  toolList(): Promise<SkillToolAvailability[]> {
    return this.tools.list();
  }

  @RequirePermission('skills:view')
  @Get(SKILL_ENDPOINTS.evaluation)
  @ApiOperation({ summary: 'Run every skill’s routing samples and report misses' })
  async evaluation(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
  ): Promise<SkillLibraryEvaluation> {
    return this.skills.evaluation(await this.viewer(user, request));
  }

  @RequirePermission('skills:view')
  @Get(SKILL_ENDPOINTS.export)
  @ApiOperation({ summary: 'Export every visible skill as SKILL.md content' })
  async exportAll(@CurrentUser() user: UserProfile, @Req() request: Request): Promise<SkillExport> {
    return this.skills.exportAll(await this.viewer(user, request));
  }

  @RequirePermission('skills:view')
  @Post(SKILL_ENDPOINTS.route)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Preview which skills an AI step would load for an input' })
  @ApiBody({ type: SkillRouteRequestDto })
  async route(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Body(new ZodValidationPipe(skillRouteRequestSchema))
    body: z.output<typeof skillRouteRequestSchema>,
  ): Promise<SkillRouteResult> {
    return this.skills.route(await this.viewer(user, request), body);
  }

  @RequirePermission('skills:create')
  @Post()
  @ApiOperation({ summary: 'Create a custom knowledge skill (shared or for this project)' })
  @ApiBody({ type: SkillCreateDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: SkillDetailDto })
  async create(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Body(new ZodValidationPipe(skillCreateInputSchema)) body: SkillCreateData,
  ): Promise<SkillDetail> {
    return this.skills.create(await this.viewer(user, request), body);
  }

  @RequirePermission('skills:create')
  @Post(SKILL_ENDPOINTS.import)
  @ApiOperation({ summary: 'Import a SKILL.md file; it waits for an admin to review it' })
  @ApiBody({ type: SkillCreateDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: SkillDetailDto })
  async import(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Body(new ZodValidationPipe(skillCreateInputSchema)) body: SkillCreateData,
  ): Promise<SkillDetail> {
    return this.skills.create(await this.viewer(user, request), body, true);
  }

  @RequirePermission('skills:view')
  @Get(':skillId')
  @ApiOperation({ summary: 'Get a skill with its content, tools and dependencies' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  async get(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillDetail> {
    return this.skills.get(await this.viewer(user, request), skillId);
  }

  @RequirePermission('skills:view')
  @Get(`:skillId/${SKILL_ENDPOINTS.versions}`)
  @ApiOperation({ summary: 'List every version of a skill, newest first' })
  @ApiResponse({ status: HttpStatus.OK, type: [SkillVersionDto] })
  async versions(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillVersion[]> {
    return this.skills.versions(await this.viewer(user, request), skillId);
  }

  @RequirePermission('skills:view')
  @Get(`:skillId/${SKILL_ENDPOINTS.usage}`)
  @ApiOperation({ summary: 'Execution statistics and recent executions of a skill' })
  async usage(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillUsage> {
    return this.skills.usage(await this.viewer(user, request), skillId);
  }

  @RequirePermission('skills:view')
  @Get(`:skillId/${SKILL_ENDPOINTS.quality}`)
  @ApiOperation({
    summary: 'Quality score, missing sections, content findings and routing samples',
  })
  async quality(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillQuality> {
    return this.skills.quality(await this.viewer(user, request), skillId);
  }

  @RequirePermission('skills:view')
  @Get(`:skillId/${SKILL_ENDPOINTS.export}`)
  @ApiOperation({ summary: 'Export one skill as SKILL.md content' })
  async export(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillExport> {
    return this.skills.export(await this.viewer(user, request), skillId);
  }

  @RequirePermission('skills:edit')
  @Post(`:skillId/${SKILL_ENDPOINTS.versions}`)
  @ApiOperation({
    summary: 'Save an edit as a new version. Non-admin edits to shared skills wait for review.',
  })
  @ApiBody({ type: SkillVersionInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: SkillDetailDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: SKILL_MESSAGES.frontmatterMissing })
  async createVersion(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body(new ZodValidationPipe(skillVersionInputSchema)) data: SkillVersionData,
  ): Promise<SkillDetail> {
    return this.skills.createVersion(await this.viewer(user, request), skillId, data);
  }

  @RequirePermission('skills:approve')
  @Post(`:skillId/${SKILL_ENDPOINTS.versions}/:versionId/${SKILL_ENDPOINTS.approve}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a version waiting for review and make it active (admins)' })
  @ApiBody({ type: SkillReviewDto })
  async approve(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body(new ZodValidationPipe(skillReviewInputSchema))
    body: z.output<typeof skillReviewInputSchema>,
  ): Promise<SkillDetail> {
    const viewer = await this.viewer(user, request);
    return this.skills.review(viewer, skillId, versionId, 'approved', body.note ?? null);
  }

  @RequirePermission('skills:approve')
  @Post(`:skillId/${SKILL_ENDPOINTS.versions}/:versionId/${SKILL_ENDPOINTS.reject}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a version waiting for review (admins)' })
  @ApiBody({ type: SkillReviewDto })
  async reject(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body(new ZodValidationPipe(skillReviewInputSchema))
    body: z.output<typeof skillReviewInputSchema>,
  ): Promise<SkillDetail> {
    const viewer = await this.viewer(user, request);
    return this.skills.review(viewer, skillId, versionId, 'rejected', body.note ?? null);
  }

  @RequirePermission('skills:edit')
  @Post(`:skillId/${SKILL_ENDPOINTS.activate}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a skill so AI steps use it' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  async activate(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillDetail> {
    return this.skills.setActive(await this.viewer(user, request), skillId, true);
  }

  @RequirePermission('skills:delete')
  @Post(`:skillId/${SKILL_ENDPOINTS.deactivate}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a skill; platform skills need an admin' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  async deactivate(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
  ): Promise<SkillDetail> {
    return this.skills.setActive(await this.viewer(user, request), skillId, false);
  }

  @RequirePermission('skills:edit')
  @Post(`:skillId/${SKILL_ENDPOINTS.rollback}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Make an earlier approved version the active one' })
  @ApiBody({ type: SkillRollbackDto })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: SKILL_MESSAGES.versionNotFound })
  async rollback(
    @CurrentUser() user: UserProfile,
    @Req() request: Request,
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body(new ZodValidationPipe(skillRollbackSchema)) { versionId }: SkillRollbackInput,
  ): Promise<SkillDetail> {
    return this.skills.rollback(await this.viewer(user, request), skillId, versionId);
  }

  private async viewer(user: UserProfile, request: Request): Promise<SkillViewer> {
    const header = projectHeader.safeParse(request.header(PROJECT_CONTEXT_HEADERS.project));
    if (!header.success) return { user, projectId: null };
    if (!(await this.access.canAccess(user, header.data))) {
      throw new ForbiddenException(PROJECT_MESSAGES.notMember);
    }
    return { user, projectId: header.data };
  }
}
