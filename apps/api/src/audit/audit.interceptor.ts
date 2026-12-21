import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { catchError, Observable, tap, throwError } from 'rxjs';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { AuthController } from '../auth/auth.controller';
import { currentRequestId } from '../common/logging/request-context';
import { errorSummary } from '../common/utils/error-summary.util';
import type { ProjectContextValue } from '../projects/project-context';
import { PrismaService } from '../prisma/prisma.service';
import { AUDITED_METHODS, UUID_PATTERN } from './audit.constants';

const DENIED_STATUSES: number[] = [HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN];

type AuditedRequest = Request & { user?: UserProfile; projectContext?: ProjectContextValue };

const entityIdFrom = (params: Record<string, string>, body: unknown): string | null => {
  const fromParams = Object.values(params)
    .reverse()
    .find((value) => UUID_PATTERN.test(value));
  if (fromParams) return fromParams;
  const id = (body as { id?: unknown } | null)?.id;
  return typeof id === 'string' && UUID_PATTERN.test(id) ? id : null;
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<AuditedRequest>();
    const controller = context.getClass();
    if (
      context.getType() !== 'http' ||
      controller === AuthController ||
      !AUDITED_METHODS.includes(request.method)
    ) {
      return next.handle();
    }

    const save = (statusCode: number, body: unknown) =>
      void this.prisma.auditLog
        .create({
          data: {
            userId: request.user?.id ?? null,
            organizationId: request.user?.organization?.id ?? null,
            projectId: request.projectContext?.projectId ?? request.params.projectId ?? null,
            action: `${controller.name}.${context.getHandler().name}`,
            method: request.method,
            route: request.route?.path ?? request.path,
            entityId: entityIdFrom(request.params, body),
            statusCode,
            requestId: currentRequestId() ?? '',
          },
        })
        .catch((error: unknown) =>
          this.logger.warn(`Audit entry could not be saved (${errorSummary(error)})`),
        );

    return next.handle().pipe(
      tap((body) => save(http.getResponse<Response>().statusCode, body)),
      // Refused writes are security signals too: record denials, not validation errors.
      catchError((error: unknown) => {
        if (error instanceof HttpException && DENIED_STATUSES.includes(error.getStatus())) {
          save(error.getStatus(), null);
        }
        return throwError(() => error);
      }),
    );
  }
}
