import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpStatus,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { hasPermission, ROLE_MESSAGES, type Permission } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';

const PERMISSION_KEY = 'requiredPermission';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permission = this.reflector.getAllAndOverride<Permission | undefined>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!permission) return true;
    const { user } = context.switchToHttp().getRequest<Request & { user?: UserProfile }>();
    if (!user || !hasPermission(user.role, permission)) {
      throw new ForbiddenException(ROLE_MESSAGES.forbidden);
    }
    return true;
  }
}

export const RequirePermission = (permission: Permission) =>
  applyDecorators(
    SetMetadata(PERMISSION_KEY, permission),
    UseGuards(PermissionsGuard),
    ApiResponse({ status: HttpStatus.FORBIDDEN, description: ROLE_MESSAGES.forbidden }),
  );
