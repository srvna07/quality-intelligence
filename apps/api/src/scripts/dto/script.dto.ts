import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HEALING_CONFIDENCE,
  PROPOSAL_STATUSES,
  SCRIPT_SOURCES,
  type HealingConfidence,
  type ProposalStatus,
  type ScriptSource,
} from '@quality-intelligence/shared/tokens';
import type { ExplorationStep } from '@quality-intelligence/shared/types';

export class GenerateScriptDto {
  @ApiProperty({ description: 'An approved test case' })
  testCaseId!: string;
}

export class ScriptVersionInputDto {
  @ApiProperty()
  code!: string;

  @ApiPropertyOptional({ nullable: true })
  changeNote?: string | null;
}

export class HealScriptDto {
  @ApiProperty({ description: 'A failed run of this script' })
  runId!: string;
}

export class TestScriptSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projectId!: string;

  @ApiProperty()
  testCaseId!: string;

  @ApiProperty()
  testCaseTitle!: string;

  @ApiProperty({ example: 'test_sign_in_wrong_password.py' })
  fileName!: string;

  @ApiProperty()
  currentVersion!: number;

  @ApiProperty({ enum: SCRIPT_SOURCES })
  currentSource!: ScriptSource;

  @ApiProperty()
  pendingProposals!: number;

  @ApiProperty()
  updatedAt!: Date;
}

export class TestScriptDetailDto extends TestScriptSummaryDto {
  @ApiProperty()
  currentVersionId!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty({ type: [String] })
  notes!: string[];
}

export class TestScriptVersionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  scriptId!: string;

  @ApiProperty()
  version!: number;

  @ApiProperty()
  code!: string;

  @ApiProperty({ enum: SCRIPT_SOURCES })
  source!: ScriptSource;

  @ApiProperty({ nullable: true })
  changeNote!: string | null;

  @ApiProperty({ type: [Object] })
  exploration!: ExplorationStep[];

  @ApiProperty()
  createdAt!: Date;
}

export class HealingProposalDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  scriptId!: string;

  @ApiProperty({ nullable: true })
  runId!: string | null;

  @ApiProperty()
  baseVersion!: number;

  @ApiProperty()
  baseCode!: string;

  @ApiProperty()
  proposedCode!: string;

  @ApiProperty()
  rootCause!: string;

  @ApiProperty()
  fixSummary!: string;

  @ApiProperty({ enum: HEALING_CONFIDENCE })
  confidence!: HealingConfidence;

  @ApiProperty({ enum: PROPOSAL_STATUSES })
  status!: ProposalStatus;

  @ApiProperty()
  createdAt!: Date;
}
