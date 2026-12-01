import { ApiProperty } from '@nestjs/swagger';
import { RUN_STATUSES, type RunStatus } from '@quality-intelligence/shared/tokens';
import type { RunArtifact, RunFailure, RunStep } from '@quality-intelligence/shared/types';

export class CreateRunDto {
  @ApiProperty()
  scriptId!: string;
}

export class TestRunDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty()
  environmentId!: string;

  @ApiProperty()
  environmentName!: string;

  @ApiProperty()
  scriptId!: string;

  @ApiProperty()
  scriptFileName!: string;

  @ApiProperty()
  scriptVersion!: number;

  @ApiProperty()
  testCaseTitle!: string;

  @ApiProperty({ enum: RUN_STATUSES })
  status!: RunStatus;

  @ApiProperty({ nullable: true })
  startedAt!: Date | null;

  @ApiProperty({ nullable: true })
  finishedAt!: Date | null;

  @ApiProperty({ nullable: true })
  durationMs!: number | null;

  @ApiProperty({ nullable: true })
  errorMessage!: string | null;

  @ApiProperty({ type: Object, nullable: true })
  failure!: RunFailure | null;

  @ApiProperty({ type: [Object] })
  artifacts!: RunArtifact[];

  @ApiProperty()
  createdAt!: Date;
}

export class TestRunDetailDto extends TestRunDto {
  @ApiProperty()
  logs!: string;

  @ApiProperty({ type: [Object] })
  steps!: RunStep[];
}

export class TestRunPageDto {
  @ApiProperty({ type: () => [TestRunDto] })
  items!: TestRunDto[];

  @ApiProperty()
  total!: number;

  @ApiProperty()
  page!: number;

  @ApiProperty()
  pageSize!: number;
}
