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
import type { z } from 'zod';
import { EMPLOYEES_CONTROLLER_PATH, RBAC_MESSAGES } from '@quality-intelligence/shared/tokens';
import {
  assignProjectsSchema,
  createEmployeeSchema,
  employeeListQuerySchema,
  resetPasswordInputSchema,
  updateEmployeeSchema,
  type EffectiveAccess,
  type Employee,
  type EmployeePage,
  type ResetPasswordInput,
  type UserProfile,
} from '@quality-intelligence/shared/types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { RbacService } from '../rbac/rbac.service';
import { EmployeesService } from './employees.service';

@ApiTags(EMPLOYEES_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(EMPLOYEES_CONTROLLER_PATH)
export class EmployeesController {
  constructor(
    private readonly employees: EmployeesService,
    private readonly rbac: RbacService,
  ) {}

  @RequirePermission('employees:view')
  @Get()
  @ApiOperation({ summary: 'The employee directory, searchable and paged' })
  list(
    @CurrentUser() user: UserProfile,
    @Query(new ZodValidationPipe(employeeListQuerySchema))
    query: z.output<typeof employeeListQuerySchema>,
  ): Promise<EmployeePage> {
    return this.employees.list(user.organization.id, query);
  }

  @RequirePermission('employees:invite')
  @Post()
  @ApiOperation({ summary: 'Add an employee with a temporary password (or send an invitation)' })
  @ApiResponse({ status: HttpStatus.FORBIDDEN, description: RBAC_MESSAGES.escalation })
  create(
    @CurrentUser() user: UserProfile,
    @Body(new ZodValidationPipe(createEmployeeSchema)) input: z.output<typeof createEmployeeSchema>,
  ): Promise<Employee> {
    return this.employees.create(user, input);
  }

  @RequirePermission('employees:view')
  @Get(':userId')
  @ApiOperation({ summary: 'One employee with their projects' })
  get(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<Employee> {
    return this.employees.get(user.organization.id, userId);
  }

  @RequirePermission('employees:view')
  @Get(':userId/access')
  @ApiOperation({ summary: 'Effective permissions of an employee, per project' })
  access(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<EffectiveAccess> {
    return this.rbac.effectiveAccess(user.organization.id, userId);
  }

  @RequirePermission('employees:edit')
  @Patch(':userId')
  @ApiOperation({ summary: 'Edit details or change the organisation role' })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: RBAC_MESSAGES.lastOwner })
  update(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateEmployeeSchema)) input: z.output<typeof updateEmployeeSchema>,
  ): Promise<Employee> {
    return this.employees.update(user, userId, input);
  }

  @RequirePermission('employees:edit', 'projects:manage-members')
  @Post(':userId/projects')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add to projects, or change project roles, in one step' })
  assignProjects(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(assignProjectsSchema)) input: z.output<typeof assignProjectsSchema>,
  ): Promise<Employee> {
    return this.employees.assignProjects(user, userId, input.assignments);
  }

  @RequirePermission('employees:edit')
  @Delete(':userId/projects/:projectId')
  @ApiOperation({ summary: 'Remove from one project' })
  removeFromProject(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ): Promise<Employee> {
    return this.employees.removeFromProject(user, userId, projectId);
  }

  @RequirePermission('employees:deactivate')
  @Post(':userId/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend: blocks sign-in and API tokens at once' })
  suspend(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<Employee> {
    return this.employees.suspend(user, userId);
  }

  @RequirePermission('employees:deactivate')
  @Post(':userId/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lift a suspension or deactivation' })
  activate(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<Employee> {
    return this.employees.activate(user, userId);
  }

  @RequirePermission('employees:deactivate')
  @Post(':userId/deactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate the account and sign it out everywhere' })
  deactivate(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<Employee> {
    return this.employees.deactivate(user, userId);
  }

  @RequirePermission('employees:edit')
  @Post(':userId/reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password and sign the employee out' })
  resetPassword(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(resetPasswordInputSchema)) { password }: ResetPasswordInput,
  ): Promise<Employee> {
    return this.employees.resetPassword(user, userId, password);
  }

  @RequirePermission('employees:remove')
  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove from the organisation and every project; closes the account' })
  remove(
    @CurrentUser() user: UserProfile,
    @Param('userId', ParseUUIDPipe) userId: string,
  ): Promise<void> {
    return this.employees.remove(user, userId);
  }
}
