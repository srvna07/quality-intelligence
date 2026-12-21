import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ENVIRONMENT_NAMES,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_NAME_MAX_LENGTH,
  PROJECT_STATUSES,
  type EnvironmentName,
  type ProjectStatus,
} from '@quality-intelligence/shared/tokens';
import type {
  Environment,
  EnvironmentInput,
  Project,
  ProjectInput,
} from '@quality-intelligence/shared/types';

export class ProjectInputDto implements ProjectInput {
  @ApiProperty({ example: 'Signatech Portal', maxLength: PROJECT_NAME_MAX_LENGTH })
  name!: string;

  @ApiPropertyOptional({ example: 'signatech.com', nullable: true })
  domain?: string | null;

  @ApiPropertyOptional({ maxLength: PROJECT_DESCRIPTION_MAX_LENGTH, nullable: true })
  description?: string | null;

  @ApiPropertyOptional({ example: 'QI', nullable: true, description: 'Unique in the organisation' })
  key?: string | null;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES })
  status?: ProjectStatus;

  @ApiPropertyOptional({ nullable: true, description: 'An active employee of the organisation' })
  ownerId?: string | null;
}

export class EnvironmentInputDto implements EnvironmentInput {
  @ApiProperty({ enum: ENVIRONMENT_NAMES })
  name!: EnvironmentName;

  @ApiProperty({ example: 'https://dev.portal.signatech.com' })
  baseUrl!: string;

  @ApiPropertyOptional({ nullable: true })
  testUsername?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Write-only; stored encrypted' })
  testPassword?: string | null;

  @ApiPropertyOptional({ description: 'Remove the stored test password' })
  clearTestPassword?: boolean;
}

export class ProjectCreateDto extends ProjectInputDto {
  @ApiProperty({ type: () => [EnvironmentInputDto], minItems: 1 })
  environments!: EnvironmentInputDto[];
}

export class EnvironmentDto implements Environment {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty({ enum: ENVIRONMENT_NAMES })
  name!: EnvironmentName;

  @ApiProperty()
  baseUrl!: string;

  @ApiProperty({ nullable: true })
  testUsername!: string | null;

  @ApiProperty()
  hasTestPassword!: boolean;
}

export class ProjectDto implements Project {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty({ nullable: true })
  domain!: string | null;

  @ApiProperty({ nullable: true })
  description!: string | null;

  @ApiProperty({ nullable: true, example: 'QI' })
  key!: string | null;

  @ApiProperty({ enum: PROJECT_STATUSES })
  status!: ProjectStatus;

  @ApiProperty()
  organizationId!: string;

  @ApiProperty({ nullable: true, type: Object })
  owner!: Project['owner'];

  @ApiProperty()
  memberCount!: number;

  @ApiProperty({ type: () => [EnvironmentDto] })
  environments!: Environment[];
}
