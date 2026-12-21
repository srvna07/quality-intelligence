import {
  applyDecorators,
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  PERMISSION_CATALOG,
  PROJECT_CONTEXT_HEADERS,
  RBAC_MESSAGES,
  UUID_PARAM_MESSAGE,
  type PermissionKey,
} from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { RbacService } from '../rbac/rbac.service';

export const PERMISSION_KEY = 'requiredPermissions';
export const ANY_MEMBER_KEY = 'anyMemberRoute';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type GuardedRequest = Request & {
  user?: UserProfile;
  projectContext?: { projectId: string };
};

/** The project a project permission is checked against: context header, route or explicit header. */
export const requestProjectId = (request: GuardedRequest): string | null => {
  if (request.projectContext?.projectId) return request.projectContext.projectId;
  const fromRoute = request.params?.projectId;
  // A malformed id in the path is a bad request, as it would be without the guard.
  if (fromRoute !== undefined) {
    if (!UUID.test(fromRoute)) throw new BadRequestException(UUID_PARAM_MESSAGE);
    return fromRoute;
  }
  const fromHeader = request.header(PROJECT_CONTEXT_HEADERS.project);
  return fromHeader && UUID.test(fromHeader) ? fromHeader : null;
};

/**
 * Backend authorisation for every route. All listed permissions are required. Organisation
 * permissions are read from the signed-in profile; project permissions are resolved against
 * the request's project on each call, so role changes apply immediately.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissions = this.reflector.getAllAndOverride<PermissionKey[] | undefined>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!permissions?.length) return true;
    const request = context.switchToHttp().getRequest<GuardedRequest>();
    const { user } = request;
    const projectId = requestProjectId(request);
    try {
      if (!user) throw new ForbiddenException(RBAC_MESSAGES.forbidden);
      for (const permission of permissions) await this.rbac.assert(user, permission, projectId);
      return true;
    } catch (error) {
      if (error instanceof HttpException) {
        this.audit.record({
          action: `${context.getClass().name}.${context.getHandler().name}.denied`,
          userId: user?.id ?? null,
          organizationId: user?.organization.id ?? null,
          projectId,
          method: request.method,
          route: request.route?.path ?? request.path,
          statusCode: error.getStatus(),
          details: { permissions },
        });
      }
      throw error;
    }
  }
}

export const RequirePermission = (...permissions: PermissionKey[]) =>
  applyDecorators(
    SetMetadata(PERMISSION_KEY, permissions),
    UseGuards(PermissionsGuard),
    ApiResponse({
      status: HttpStatus.FORBIDDEN,
      description: `${RBAC_MESSAGES.forbidden} Requires ${permissions.join(', ')}.`,
    }),
  );

/**
 * For routes every signed-in member may call because the result is already limited to what
 * they can see (their own account, the projects they belong to). Marked so that the route
 * audit test can tell a deliberate choice from a forgotten permission.
 */
export const AnyMember = () => SetMetadata(ANY_MEMBER_KEY, true);

export const isProjectPermission = (permission: PermissionKey) =>
  PERMISSION_CATALOG[permission].scope === 'project';
