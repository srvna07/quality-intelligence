import { ApiProperty } from '@nestjs/swagger';
import { EMAIL_MAX_LENGTH, PASSWORD_MAX_LENGTH } from '@quality-intelligence/shared/tokens';
import { loginSchema, type LoginInput } from '@quality-intelligence/shared/types';

export { loginSchema };

export class LoginDto implements LoginInput {
  @ApiProperty({
    example: 'user@example.com',
    description: 'Registered user email address',
    maxLength: EMAIL_MAX_LENGTH,
  })
  email!: string;

  @ApiProperty({
    example: 'your-password',
    description: 'User password',
    maxLength: PASSWORD_MAX_LENGTH,
  })
  password!: string;
}
