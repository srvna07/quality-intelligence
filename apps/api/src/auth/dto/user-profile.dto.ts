import { ApiProperty } from '@nestjs/swagger';
import { PERMISSION_KEYS } from '@quality-intelligence/shared/tokens';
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

  @ApiProperty({ description: 'May change platform (seeded) skills' })
  isPlatformAdmin!: boolean;

  @ApiProperty({ example: { id: 'uuid', name: 'Acme', slug: 'acme', logoUrl: null } })
  organization!: UserProfile['organization'];

  @ApiProperty({ example: { id: 'uuid', key: 'org-admin', name: 'Organisation Administrator' } })
  orgRole!: UserProfile['orgRole'];

  @ApiProperty({
    isArray: true,
    enum: PERMISSION_KEYS,
    description: 'Organisation permissions. Project permissions: GET /projects/{id}/access',
  })
  permissions!: string[];
}
