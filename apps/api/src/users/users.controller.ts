import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import { ACCOUNT_CONTROLLER_PATH } from '@quality-intelligence/shared/tokens';
import {
  changePasswordInputSchema,
  createApiTokenInputSchema,
  type ApiToken,
  type ChangePasswordInput,
  type CreatedApiToken,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnyMember } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

/** The signed-in user's own account. Employee administration lives in the employees routes. */
@ApiTags(ACCOUNT_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(ACCOUNT_CONTROLLER_PATH)
export class AccountController {
  constructor(private readonly users: UsersService) {}

  @AnyMember()
  @Post('password')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change your password; your other sessions end' })
  changePassword(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(changePasswordInputSchema)) input: ChangePasswordInput,
  ): Promise<void> {
    return this.users.changePassword(user.id, input);
  }

  @AnyMember()
  @Get('tokens')
  @ApiOperation({ summary: 'Your personal access tokens (for the MCP server)' })
  tokens(@CurrentUser() user: UserProfile): Promise<ApiToken[]> {
    return this.users.listTokens(user.id);
  }

  @AnyMember()
  @Post('tokens')
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Create a personal access token; the secret is shown only once' })
  createToken(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(createApiTokenInputSchema))
    input: z.output<typeof createApiTokenInputSchema>,
  ): Promise<CreatedApiToken> {
    return this.users.createToken(user.id, input);
  }

  @AnyMember()
  @Delete('tokens/:tokenId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke one of your tokens' })
  revokeToken(
    @CurrentUser() user: UserProfile,
    @Param('tokenId', ParseUUIDPipe) tokenId: string,
  ): Promise<void> {
    return this.users.revokeToken(user.id, tokenId);
  }
}
