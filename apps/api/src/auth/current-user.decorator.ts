import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { UserProfile } from '@quality-intelligence/shared/types';

export const CurrentUser = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): UserProfile =>
    ctx.switchToHttp().getRequest<Request & { user: UserProfile }>().user,
);
