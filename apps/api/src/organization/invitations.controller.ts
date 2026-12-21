import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import { INVITATIONS_CONTROLLER_PATH, RBAC_MESSAGES } from '@quality-intelligence/shared/tokens';
import {
  acceptInvitationSchema,
  createInvitationSchema,
  invitationListQuerySchema,
  invitationTokenSchema,
  type Invitation,
  type InvitationPreview,
  type InvitationSendResult,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { InvitationsService } from './invitations.service';

/** Public routes: the recipient has no account yet. Rate limited; the token is the secret. */
@ApiTags(INVITATIONS_CONTROLLER_PATH)
@Controller(INVITATIONS_CONTROLLER_PATH)
export class InvitationAcceptController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post('public/preview')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'What an invitation link is for (organisation, inviter, role, expiry)' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: RBAC_MESSAGES.invitationInvalid })
  @ApiResponse({ status: HttpStatus.GONE, description: RBAC_MESSAGES.invitationExpired })
  preview(
    @Body(new ZodValidationPipe(invitationTokenSchema))
    input: z.output<typeof invitationTokenSchema>,
  ): Promise<InvitationPreview> {
    return this.invitations.preview(input.token);
  }

  @Post('public/accept')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Accept an invitation: set name and password, join the organisation' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: RBAC_MESSAGES.invitationUsed })
  accept(
    @Body(new ZodValidationPipe(acceptInvitationSchema))
    input: z.output<typeof acceptInvitationSchema>,
  ): Promise<{ email: string }> {
    return this.invitations.accept(input);
  }
}

@ApiTags(INVITATIONS_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(INVITATIONS_CONTROLLER_PATH)
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @RequirePermission('employees:invite')
  @Get()
  @ApiOperation({ summary: 'Invitations with their status and last delivery' })
  list(
    @CurrentUser() user: UserProfile,
    @Query(new ZodValidationPipe(invitationListQuerySchema))
    query: z.output<typeof invitationListQuerySchema>,
  ): Promise<Invitation[]> {
    return this.invitations.list(user.organization.id, query);
  }

  @RequirePermission('employees:invite')
  @UseGuards(ThrottlerGuard)
  @Post()
  @ApiOperation({ summary: 'Invite someone by email with an organisation role and projects' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: RBAC_MESSAGES.invitationPending })
  create(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(createInvitationSchema))
    input: z.output<typeof createInvitationSchema>,
  ): Promise<InvitationSendResult> {
    return this.invitations.create(user, input);
  }

  @RequirePermission('employees:invite')
  @Get(':invitationId')
  @ApiOperation({ summary: 'One invitation' })
  get(
    @CurrentUser() user: UserProfile,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ): Promise<Invitation> {
    return this.invitations.get(user.organization.id, invitationId);
  }

  @RequirePermission('invitations:manage')
  @UseGuards(ThrottlerGuard)
  @Post(':invitationId/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send again with a new link and expiry; the old link stops working' })
  resend(
    @CurrentUser() user: UserProfile,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ): Promise<InvitationSendResult> {
    return this.invitations.resend(user, invitationId);
  }

  @RequirePermission('invitations:manage')
  @Post(':invitationId/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a pending invitation' })
  revoke(
    @CurrentUser() user: UserProfile,
    @Param('invitationId', ParseUUIDPipe) invitationId: string,
  ): Promise<Invitation> {
    return this.invitations.revoke(user, invitationId);
  }
}
