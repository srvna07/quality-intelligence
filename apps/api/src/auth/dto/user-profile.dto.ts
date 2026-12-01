import { ApiProperty } from '@nestjs/swagger';
import { USER_ROLES, type UserRole } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';

export class UserProfileDto implements UserProfile {
  @ApiProperty({ example: 'ed9a78af-9928-45e3-bce7-5b0b57a7bde8' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ example: 'Jane' })
  firstName!: string;

  @ApiProperty({ example: 'Smith' })
  lastName!: string;

  @ApiProperty({ enum: USER_ROLES })
  role!: UserRole;
}
