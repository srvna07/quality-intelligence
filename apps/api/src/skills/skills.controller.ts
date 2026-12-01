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
import {
  SKILL_ENDPOINTS,
  SKILL_MESSAGES,
  SKILLS_CONTROLLER_PATH,
  PERMISSIONS,
} from '@quality-intelligence/shared/tokens';
import {
  skillRollbackSchema,
  skillVersionInputSchema,
  type SkillDetail,
  type SkillRollbackInput,
  type SkillSummary,
  type SkillVersion,
  type SkillVersionData,
} from '@quality-intelligence/shared/types';
import { RequirePermission } from '../auth/permissions.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  SkillDetailDto,
  SkillRollbackDto,
  SkillSummaryDto,
  SkillVersionDto,
  SkillVersionInputDto,
} from './dto/skill.dto';
import { SkillsService } from './skills.service';

@ApiTags(SKILLS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: SKILL_MESSAGES.notFound })
@UseGuards(JwtAuthGuard)
@Controller(SKILLS_CONTROLLER_PATH)
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Get()
  @ApiOperation({ summary: 'List skills and shared standards' })
  @ApiResponse({ status: HttpStatus.OK, type: [SkillSummaryDto] })
  list(): Promise<SkillSummary[]> {
    return this.skills.list();
  }

  @Get(':skillId')
  @ApiOperation({ summary: 'Get a skill with its active version content' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  get(@Param('skillId', ParseUUIDPipe) skillId: string): Promise<SkillDetail> {
    return this.skills.get(skillId);
  }

  @Get(`:skillId/${SKILL_ENDPOINTS.versions}`)
  @ApiOperation({ summary: 'List every version of a skill, newest first' })
  @ApiResponse({ status: HttpStatus.OK, type: [SkillVersionDto] })
  versions(@Param('skillId', ParseUUIDPipe) skillId: string): Promise<SkillVersion[]> {
    return this.skills.versions(skillId);
  }

  @RequirePermission(PERMISSIONS.skillsManage)
  @Post(`:skillId/${SKILL_ENDPOINTS.versions}`)
  @ApiOperation({ summary: 'Save an edit as a new version and make it active' })
  @ApiBody({ type: SkillVersionInputDto })
  @ApiResponse({ status: HttpStatus.CREATED, type: SkillDetailDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: SKILL_MESSAGES.frontmatterMissing })
  createVersion(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body(new ZodValidationPipe(skillVersionInputSchema)) data: SkillVersionData,
  ): Promise<SkillDetail> {
    return this.skills.createVersion(skillId, data);
  }

  @RequirePermission(PERMISSIONS.skillsManage)
  @Post(`:skillId/${SKILL_ENDPOINTS.activate}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a skill so AI steps use it' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  activate(@Param('skillId', ParseUUIDPipe) skillId: string): Promise<SkillDetail> {
    return this.skills.setActive(skillId, true);
  }

  @RequirePermission(PERMISSIONS.skillsManage)
  @Post(`:skillId/${SKILL_ENDPOINTS.deactivate}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a skill; AI steps that need it refuse to run' })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  deactivate(@Param('skillId', ParseUUIDPipe) skillId: string): Promise<SkillDetail> {
    return this.skills.setActive(skillId, false);
  }

  @RequirePermission(PERMISSIONS.skillsManage)
  @Post(`:skillId/${SKILL_ENDPOINTS.rollback}`)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Make an earlier version the active one' })
  @ApiBody({ type: SkillRollbackDto })
  @ApiResponse({ status: HttpStatus.OK, type: SkillDetailDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: SKILL_MESSAGES.versionNotFound })
  rollback(
    @Param('skillId', ParseUUIDPipe) skillId: string,
    @Body(new ZodValidationPipe(skillRollbackSchema)) { versionId }: SkillRollbackInput,
  ): Promise<SkillDetail> {
    return this.skills.rollback(skillId, versionId);
  }
}
