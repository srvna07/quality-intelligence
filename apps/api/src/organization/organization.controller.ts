import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { z } from 'zod';
import { ORGANIZATION_CONTROLLER_PATH, RBAC_MESSAGES } from '@quality-intelligence/shared/tokens';
import {
  accessCheckQuerySchema,
  emailSettingsInputSchema,
  emailTestInputSchema,
  organizationUpdateSchema,
  type AccessCheckResult,
  type EmailDelivery,
  type EmailSettings,
  type EmailTestResult,
  type Organization,
  type OrganizationSummary,
  type OrganizationUpdateInput,
  type PermissionEntry,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AnyMember, RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RbacService } from '../rbac/rbac.service';
import { EmailService } from './email.service';
import { OrganizationService } from './organization.service';

@ApiTags(ORGANIZATION_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(ORGANIZATION_CONTROLLER_PATH)
export class OrganizationController {
  constructor(
    private readonly organizations: OrganizationService,
    private readonly email: EmailService,
    private readonly rbac: RbacService,
  ) {}

  @AnyMember()
  @Get()
  @ApiOperation({ summary: 'Your organisation: name, logo, details and access policies' })
  get(@CurrentUser() user: UserProfile): Promise<Organization> {
    return this.organizations.get(user.organization.id);
  }

  @RequirePermission('organisation:manage')
  @Patch()
  @ApiOperation({ summary: 'Update organisation details and access policies' })
  update(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(organizationUpdateSchema)) input: OrganizationUpdateInput,
  ): Promise<Organization> {
    return this.organizations.update(user.organization.id, user.id, input);
  }

  @RequirePermission('employees:view')
  @Get('summary')
  @ApiOperation({
    summary: 'Counts of employees, invitations, projects and roles; owners and admins',
  })
  summary(@CurrentUser() user: UserProfile): Promise<OrganizationSummary> {
    return this.organizations.summary(user.organization.id);
  }

  @RequirePermission('roles:view')
  @Get('permissions')
  @ApiOperation({ summary: 'The permission catalogue, grouped by module and scope' })
  permissions(): PermissionEntry[] {
    return this.organizations.permissionCatalog();
  }

  @RequirePermission('employees:view')
  @Get('access')
  @ApiOperation({ summary: 'Check whether an employee holds a permission, and why' })
  access(
    @CurrentUser() user: UserProfile,
    @Query(new ZodValidationPipe(accessCheckQuerySchema))
    query: z.output<typeof accessCheckQuerySchema>,
  ): Promise<AccessCheckResult> {
    return this.rbac.explain(user.organization.id, query.userId, query.permission, query.projectId);
  }

  @RequirePermission('email-settings:manage')
  @Get('email')
  @ApiOperation({ summary: 'SMTP settings (the password is never returned)' })
  emailSettings(@CurrentUser() user: UserProfile): Promise<EmailSettings> {
    return this.email.getSettings(user.organization.id);
  }

  @RequirePermission('email-settings:manage')
  @Put('email')
  @ApiOperation({ summary: 'Save SMTP settings; the password is stored encrypted' })
  saveEmailSettings(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(emailSettingsInputSchema))
    input: z.output<typeof emailSettingsInputSchema>,
  ): Promise<EmailSettings> {
    return this.email.saveSettings(user.organization.id, user.id, input);
  }

  @RequirePermission('email-settings:manage')
  @Post('email/test')
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a test email with the saved settings' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: RBAC_MESSAGES.emailNotConfigured })
  testEmail(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(emailTestInputSchema)) input: z.output<typeof emailTestInputSchema>,
  ): Promise<EmailTestResult> {
    return this.email.sendTest(user.organization.id, user.id, input.to);
  }

  @RequirePermission('email-settings:manage')
  @Get('email/deliveries')
  @ApiOperation({ summary: 'The latest emails sent and their delivery status' })
  deliveries(@CurrentUser() user: UserProfile): Promise<EmailDelivery[]> {
    return this.email.deliveries(user.organization.id);
  }
}
