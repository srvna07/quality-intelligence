import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import {
  ACCOUNT_CONTROLLER_PATH,
  PERMISSIONS,
  USER_MESSAGES,
  USERS_CONTROLLER_PATH,
} from '@quality-intelligence/shared/tokens';
import {
  changePasswordInputSchema,
  createApiTokenInputSchema,
  createUserInputSchema,
  resetPasswordInputSchema,
  updateUserInputSchema,
  type ApiToken,
  type ChangePasswordInput,
  type CreateUserInput,
  type CreatedApiToken,
  type ManagedUser,
  type ResetPasswordInput,
  type UpdateUserInput,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@ApiTags(USERS_CONTROLLER_PATH)
@ApiBearerAuth()
@ApiResponse({ status: HttpStatus.NOT_FOUND, description: USER_MESSAGES.notFound })
@UseGuards(JwtAuthGuard)
@Controller(USERS_CONTROLLER_PATH)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermission(PERMISSIONS.usersManage)
  @ApiOperation({ summary: 'List users (admins)' })
  list(): Promise<ManagedUser[]> {
    return this.users.list();
  }

  @Post()
  @RequirePermission(PERMISSIONS.usersManage)
  @ApiOperation({ summary: 'Create a user with a role and a first password (admins)' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: USER_MESSAGES.emailTaken })
  create(
    @Body(new ZodValidationPipe(createUserInputSchema)) input: CreateUserInput,
  ): Promise<ManagedUser> {
    return this.users.create(input);
  }

  @Patch(':userId')
  @RequirePermission(PERMISSIONS.usersManage)
  @ApiOperation({ summary: 'Change a user name or role (admins)' })
  update(
    @CurrentUser() actor: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateUserInputSchema)) input: UpdateUserInput,
  ): Promise<ManagedUser> {
    return this.users.update(actor.id, userId, input);
  }

  @Post(':userId/deactivate')
  @RequirePermission(PERMISSIONS.usersManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a user: signs them out and revokes their tokens' })
  deactivate(
    @CurrentUser() actor: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<ManagedUser> {
    return this.users.deactivate(actor.id, userId);
  }

  @Post(':userId/reactivate')
  @RequirePermission(PERMISSIONS.usersManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reactivate a user and clear any sign-in lock' })
  reactivate(@Param('userId', ParseUUIDPipe) userId: string): Promise<ManagedUser> {
    return this.users.reactivate(userId);
  }

  @Post(':userId/reset-password')
  @RequirePermission(PERMISSIONS.usersManage)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password for a user and end their sessions' })
  resetPassword(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(resetPasswordInputSchema)) { password }: ResetPasswordInput,
  ): Promise<ManagedUser> {
    return this.users.resetPassword(userId, password);
  }
}

@ApiTags(ACCOUNT_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(ACCOUNT_CONTROLLER_PATH)
export class AccountController {
  constructor(private readonly users: UsersService) {}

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

  @Get('tokens')
  @ApiOperation({ summary: 'Your personal access tokens (for the MCP server)' })
  tokens(@CurrentUser() user: UserProfile): Promise<ApiToken[]> {
    return this.users.listTokens(user.id);
  }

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
