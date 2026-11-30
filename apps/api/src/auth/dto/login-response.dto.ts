import { ApiProperty } from '@nestjs/swagger';
import type { LoginResponse } from '@quality-intelligence/shared/types';

export class LoginResponseDto implements LoginResponse {
  @ApiProperty({
    description: 'JWT access token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken!: string;
}
