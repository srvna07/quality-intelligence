import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AI_OUTPUT_SCHEMA_NAMES,
  SKILL_KINDS,
  type AiOutputSchemaName,
  type SkillKind,
} from '@quality-intelligence/shared/tokens';
import type {
  SkillDetail,
  SkillSummary,
  SkillVersion,
  SkillVersionInput,
} from '@quality-intelligence/shared/types';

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
}

export class SkillDetailDto extends SkillSummaryDto implements SkillDetail {
  @ApiProperty({ nullable: true })
  activeVersionId!: string | null;

  @ApiProperty({ description: 'Markdown with YAML frontmatter' })
  content!: string;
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
