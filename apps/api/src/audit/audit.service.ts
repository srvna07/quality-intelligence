import { Injectable, Logger } from '@nestjs/common';
import { currentRequestId } from '../common/logging/request-context';
import { errorSummary } from '../common/utils/error-summary.util';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditEntry {
  action: string;
  userId?: string | null;
  projectId?: string | null;
  entityId?: string | null;
  method?: string;
  route?: string;
  statusCode: number;
}

/** Writes security-relevant events that the request interceptor cannot see, such as sign-ins. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  record(entry: AuditEntry): void {
    void this.prisma.auditLog
      .create({
        data: {
          action: entry.action,
          userId: entry.userId ?? null,
          projectId: entry.projectId ?? null,
          entityId: entry.entityId ?? null,
          method: entry.method ?? 'POST',
          route: entry.route ?? '',
          statusCode: entry.statusCode,
          requestId: currentRequestId() ?? '',
        },
      })
      .catch((error: unknown) =>
        this.logger.warn(`Audit entry could not be saved (${errorSummary(error)})`),
      );
  }
}
