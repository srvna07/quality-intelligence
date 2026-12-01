import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  REQUIREMENT_PRIORITIES,
  REQUIREMENT_SOURCES,
  type RequirementPriority,
  type RequirementSource,
} from '@quality-intelligence/shared/tokens';
import type {
  AzureConnectionInput,
  Requirement,
  RequirementInput,
} from '@quality-intelligence/shared/types';

export class RequirementInputDto implements RequirementInput {
  @ApiProperty({ example: 'As a user I can reset my password' })
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  acceptanceCriteria!: string;

  @ApiProperty({ enum: REQUIREMENT_PRIORITIES })
  priority!: RequirementPriority;

  @ApiProperty({ type: [String] })
  tags!: string[];
}

export class RequirementDto implements Requirement {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  acceptanceCriteria!: string;

  @ApiProperty({ enum: REQUIREMENT_PRIORITIES })
  priority!: RequirementPriority;

  @ApiProperty({ type: [String] })
  tags!: string[];

  @ApiProperty({ enum: REQUIREMENT_SOURCES })
  source!: RequirementSource;

  @ApiProperty({ nullable: true })
  externalId!: string | null;

  @ApiProperty({ nullable: true })
  externalUrl!: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class AzureConnectionInputDto implements AzureConnectionInput {
  @ApiProperty({ example: 'https://dev.azure.com/signatech' })
  organizationUrl!: string;

  @ApiProperty({ example: 'Portal' })
  azureProject!: string;

  @ApiPropertyOptional({ nullable: true, description: 'Write-only; required the first time' })
  pat?: string | null;
}

export class AzureConnectionDto {
  @ApiProperty()
  organizationUrl!: string;

  @ApiProperty()
  azureProject!: string;

  @ApiProperty()
  hasPat!: boolean;
}

export class AzureImportDto {
  @ApiProperty({ enum: ['ids', 'query'] })
  mode!: 'ids' | 'query';

  @ApiPropertyOptional({ type: [Number] })
  ids?: number[];

  @ApiPropertyOptional()
  wiql?: string;
}

export class AzureImportResultDto {
  @ApiProperty()
  created!: number;

  @ApiProperty()
  updated!: number;

  @ApiProperty()
  skipped!: number;

  @ApiProperty({ type: () => [RequirementDto] })
  requirements!: RequirementDto[];
}
