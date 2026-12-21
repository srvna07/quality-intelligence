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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  PERMISSION_SCOPES,
  RBAC_MESSAGES,
  ROLES_CONTROLLER_PATH,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';
import {
  roleDuplicateSchema,
  roleInputSchema,
  roleUpdateSchema,
  type AuditLog,
  type Role,
  type RoleDuplicateInput,
  type RoleInput,
  type RoleMember,
  type RoleUpdateInput,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RolesService } from './roles.service';

@ApiTags(ROLES_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(ROLES_CONTROLLER_PATH)
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @RequirePermission('roles:view')
  @Get()
  @ApiOperation({ summary: 'Organisation and project roles with their permissions and usage' })
  list(@CurrentUser() user: UserProfile, @Query('scope') scope?: string): Promise<Role[]> {
    const valid = PERMISSION_SCOPES.includes(scope as PermissionScope)
      ? (scope as PermissionScope)
      : undefined;
    return this.roles.list(user.organization.id, valid);
  }

  @RequirePermission('roles:create', 'permissions:assign')
  @Post()
  @ApiOperation({ summary: 'Create a custom role' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: RBAC_MESSAGES.escalation })
  create(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(roleInputSchema)) input: RoleInput,
  ): Promise<Role> {
    return this.roles.create(user, input);
  }

  @RequirePermission('roles:view')
  @Get(':roleId')
  @ApiOperation({ summary: 'One role' })
  get(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ): Promise<Role> {
    return this.roles.get(user.organization.id, roleId);
  }

  @RequirePermission('roles:edit', 'permissions:assign')
  @Patch(':roleId')
  @ApiOperation({ summary: 'Rename, change permissions, activate or deactivate a custom role' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: RBAC_MESSAGES.systemRoleLocked })
  update(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body(new ZodValidationPipe(roleUpdateSchema)) input: RoleUpdateInput,
  ): Promise<Role> {
    return this.roles.update(user, roleId, input);
  }

  @RequirePermission('roles:create', 'permissions:assign')
  @Post(':roleId/duplicate')
  @ApiOperation({ summary: 'Copy a role (system or custom) into a new custom role' })
  duplicate(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @Body(new ZodValidationPipe(roleDuplicateSchema)) input: RoleDuplicateInput,
  ): Promise<Role> {
    return this.roles.duplicate(user, roleId, input.name);
  }

  @RequirePermission('roles:delete')
  @Delete(':roleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a custom role nobody holds' })
  @ApiResponse({ status: HttpStatus.CONFLICT, description: RBAC_MESSAGES.roleInUse })
  remove(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ): Promise<void> {
    return this.roles.remove(user, roleId);
  }

  @RequirePermission('roles:view', 'employees:view')
  @Get(':roleId/members')
  @ApiOperation({ summary: 'Employees holding the role (with the project for project roles)' })
  members(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ): Promise<RoleMember[]> {
    return this.roles.members(user.organization.id, roleId);
  }

  @RequirePermission('roles:view', 'audit-logs:view')
  @Get(':roleId/history')
  @ApiOperation({ summary: 'Change history of the role' })
  history(
    @CurrentUser() user: UserProfile,
    @Param('roleId', ParseUUIDPipe) roleId: string,
  ): Promise<AuditLog[]> {
    return this.roles.history(user.organization.id, roleId);
  }
}
