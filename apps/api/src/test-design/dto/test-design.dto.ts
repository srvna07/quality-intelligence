import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONTENT_ORIGINS,
  REQUIREMENT_PRIORITIES,
  REVIEW_STATUSES,
  SCENARIO_TYPES,
  type ContentOrigin,
  type RequirementPriority,
  type ReviewStatus,
  type ScenarioType,
} from '@quality-intelligence/shared/tokens';
import type {
  RequirementAnalysisOutput,
  TestDataItem,
  TestStep,
} from '@quality-intelligence/shared/types';

export class ReviewStatusDto {
  @ApiProperty({ enum: REVIEW_STATUSES })
  status!: ReviewStatus;
}

export class GenerateScenariosDto {
  @ApiPropertyOptional({ description: 'Run a fresh requirement analysis first', default: false })
  refreshAnalysis?: boolean;
}

export class RequirementAnalysisDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  requirementId!: string;

  @ApiProperty({ type: Object })
  content!: RequirementAnalysisOutput;

  @ApiProperty()
  createdAt!: Date;
}

export class LatestAnalysisDto {
  @ApiProperty({ type: () => RequirementAnalysisDto, nullable: true })
  analysis!: RequirementAnalysisDto | null;
}

export class TestScenarioInputDto {
  @ApiProperty()
  title!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty({ enum: SCENARIO_TYPES })
  type!: ScenarioType;

  @ApiProperty({ enum: REQUIREMENT_PRIORITIES })
  priority!: RequirementPriority;

  @ApiProperty({ type: [String] })
  preconditions!: string[];

  @ApiProperty({ type: [String] })
  coveredCriteria!: string[];
}

export class TestScenarioDto extends TestScenarioInputDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty()
  requirementId!: string;

  @ApiProperty({ enum: REVIEW_STATUSES })
  status!: ReviewStatus;

  @ApiProperty({ enum: CONTENT_ORIGINS })
  origin!: ContentOrigin;

  @ApiProperty()
  testCaseCount!: number;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class TestStepDto implements TestStep {
  @ApiProperty()
  action!: string;

  @ApiProperty()
  expectedResult!: string;
}

export class TestDataItemDto implements TestDataItem {
  @ApiProperty()
  field!: string;

  @ApiProperty()
  value!: string;
}

export class TestCaseInputDto {
  @ApiProperty()
  title!: string;

  @ApiProperty()
  objective!: string;

  @ApiProperty({ type: [String] })
  preconditions!: string[];

  @ApiProperty({ type: () => [TestStepDto] })
  steps!: TestStepDto[];

  @ApiProperty({ type: () => [TestDataItemDto] })
  testData!: TestDataItemDto[];

  @ApiProperty({ enum: REQUIREMENT_PRIORITIES })
  priority!: RequirementPriority;

  @ApiProperty({ type: [String] })
  tags!: string[];
}

export class TestCaseDto extends TestCaseInputDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty()
  scenarioId!: string;

  @ApiProperty()
  requirementId!: string;

  @ApiProperty({ enum: REVIEW_STATUSES })
  status!: ReviewStatus;

  @ApiProperty({ enum: CONTENT_ORIGINS })
  origin!: ContentOrigin;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}
