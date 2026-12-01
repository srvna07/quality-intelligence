import { ApiProperty } from '@nestjs/swagger';
import {
  AI_JOB_KINDS,
  AI_JOB_STATUSES,
  type AiJobKind,
  type AiJobStatus,
} from '@quality-intelligence/shared/tokens';

export class AiJobErrorDto {
  @ApiProperty()
  status!: number;

  @ApiProperty()
  message!: string;
}

export class AiJobDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: AI_JOB_KINDS })
  kind!: AiJobKind;

  @ApiProperty({ enum: AI_JOB_STATUSES })
  status!: AiJobStatus;

  @ApiProperty({
    nullable: true,
    description: 'The finished result, shaped like the sync endpoint',
  })
  result!: unknown;

  @ApiProperty({ type: AiJobErrorDto, nullable: true })
  error!: AiJobErrorDto | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty({ nullable: true })
  finishedAt!: Date | null;
}
