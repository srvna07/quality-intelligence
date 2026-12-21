import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AI_OUTPUT_SCHEMA_NAMES,
  REQUIREMENT_PRIORITIES,
  SKILL_AGENTS,
  SKILL_DOMAINS,
  SKILL_KINDS,
  SKILL_SCOPES,
  SKILL_STAGES,
  SKILL_TOOLS,
  SKILL_VERSION_STATUSES,
  type AiOutputSchemaName,
  type SkillAgent,
  type SkillDomain,
  type SkillKind,
  type SkillScope,
  type SkillStage,
  type SkillTool,
  type SkillVersionStatus,
} from '@quality-intelligence/shared/tokens';
import type {
  SkillCreateInput,
  SkillDetail,
  SkillReference,
  SkillReviewInput,
  SkillRouteRequest,
  SkillSummary,
  SkillToolAvailability,
  SkillUsageStats,
  SkillVersion,
  SkillVersionInput,
} from '@quality-intelligence/shared/types';

export class SkillUsageStatsDto implements SkillUsageStats {
  @ApiProperty()
  executions!: number;

  @ApiProperty()
  succeeded!: number;

  @ApiProperty()
  failed!: number;

  @ApiProperty({ nullable: true })
  lastUsedAt!: Date | null;
}

export class SkillToolAvailabilityDto implements SkillToolAvailability {
  @ApiProperty({ enum: SKILL_TOOLS })
  id!: SkillTool;

  @ApiProperty()
  name!: string;

  @ApiProperty({ enum: ['available', 'not_installed', 'not_configured', 'not_authorised'] })
  status!: SkillToolAvailability['status'];

  @ApiProperty()
  detail!: string;
}

export class SkillReferenceDto implements SkillReference {
  @ApiProperty()
  slug!: string;

  @ApiProperty({ nullable: true })
  name!: string | null;

  @ApiProperty({ nullable: true })
  id!: string | null;

  @ApiProperty()
  available!: boolean;
}

export class SkillSummaryDto implements SkillSummary {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'requirement-analysis' })
  slug!: string;

  @ApiProperty({ enum: SKILL_KINDS })
  kind!: SkillKind;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty({ nullable: true })
  activeVersion!: number | null;

  @ApiProperty()
  latestVersion!: number;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({ enum: SKILL_DOMAINS, nullable: true })
  domain!: SkillDomain | null;

  @ApiProperty({ nullable: true })
  category!: string | null;

  @ApiProperty({ enum: SKILL_SCOPES })
  scope!: SkillScope;

  @ApiProperty({ nullable: true })
  projectId!: string | null;

  @ApiProperty({ description: 'Shipped with the platform; only admins change it directly' })
  isProtected!: boolean;

  @ApiProperty({ enum: SKILL_STAGES, isArray: true })
  stages!: SkillStage[];

  @ApiProperty({ enum: SKILL_AGENTS, isArray: true })
  agents!: SkillAgent[];

  @ApiProperty({ enum: SKILL_TOOLS, isArray: true })
  tools!: SkillTool[];

  @ApiProperty()
  pendingReview!: boolean;

  @ApiProperty({ minimum: 0, maximum: 100 })
  qualityScore!: number;

  @ApiProperty({ type: SkillUsageStatsDto })
  usage!: SkillUsageStats;
}

export class SkillDetailDto extends SkillSummaryDto implements SkillDetail {
  @ApiProperty({ nullable: true })
  activeVersionId!: string | null;

  @ApiProperty({ description: 'Markdown with YAML frontmatter' })
  content!: string;

  @ApiProperty({ type: [String] })
  keywords!: string[];

  @ApiProperty({ type: [String] })
  standards!: string[];

  @ApiProperty({ type: [String] })
  inputs!: string[];

  @ApiProperty({ type: [SkillReferenceDto] })
  dependsOn!: SkillReference[];

  @ApiProperty({ type: [SkillReferenceDto] })
  usedBy!: SkillReference[];

  @ApiProperty({ type: [SkillToolAvailabilityDto] })
  toolAvailability!: SkillToolAvailability[];
}

export class SkillVersionDto implements SkillVersion {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  skillId!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  content!: string;

  @ApiProperty({ enum: AI_OUTPUT_SCHEMA_NAMES, nullable: true })
  outputSchema!: AiOutputSchemaName | null;

  @ApiProperty({ nullable: true })
  changeNote!: string | null;

  @ApiProperty({ enum: SKILL_VERSION_STATUSES })
  status!: SkillVersionStatus;

  @ApiProperty({ nullable: true })
  createdByName!: string | null;

  @ApiProperty({ nullable: true })
  reviewedByName!: string | null;

  @ApiProperty({ nullable: true })
  reviewedAt!: Date | null;

  @ApiProperty({ nullable: true })
  reviewNote!: string | null;

  @ApiProperty()
  createdAt!: Date;
}

export class SkillVersionInputDto implements SkillVersionInput {
  @ApiProperty({ description: 'Full SKILL.md content including frontmatter' })
  content!: string;

  @ApiPropertyOptional({ nullable: true })
  changeNote?: string | null;
}

export class SkillRollbackDto {
  @ApiProperty()
  versionId!: string;
}

export class SkillCreateDto implements SkillCreateInput {
  @ApiProperty({ description: 'Full SKILL.md content including frontmatter' })
  content!: string;

  @ApiProperty({ enum: SKILL_SCOPES })
  scope!: SkillScope;

  @ApiPropertyOptional({ nullable: true })
  changeNote?: string | null;
}

export class SkillReviewDto implements SkillReviewInput {
  @ApiPropertyOptional({ nullable: true })
  note?: string | null;
}

export class SkillRouteRequestDto implements SkillRouteRequest {
  @ApiProperty({ enum: SKILL_STAGES })
  stage!: SkillStage;

  @ApiProperty({ description: 'The requirement or other input to route' })
  text!: string;

  @ApiPropertyOptional({ type: [String] })
  tags?: string[];

  @ApiPropertyOptional({ enum: REQUIREMENT_PRIORITIES })
  priority?: SkillRouteRequest['priority'];
}
