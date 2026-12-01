import { Controller, Get, HttpStatus, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { AUDIT_CONTROLLER_PATH, PERMISSIONS } from '@quality-intelligence/shared/tokens';
import { auditListQuerySchema, type AuditLogPage } from '@quality-intelligence/shared/types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequirePermission } from '../auth/permissions.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags(AUDIT_CONTROLLER_PATH)
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller(AUDIT_CONTROLLER_PATH)
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermission(PERMISSIONS.auditRead)
  @ApiOperation({ summary: 'List audit entries for create, edit and delete actions' })
  @ApiResponse({ status: HttpStatus.OK, description: 'One page of audit entries, newest first' })
  async list(
    @Query(new ZodValidationPipe(auditListQuerySchema))
    query: z.output<typeof auditListQuerySchema>,
  ): Promise<AuditLogPage> {
    const where = { projectId: query.projectId };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    const userIds = [...new Set(rows.flatMap((row) => (row.userId ? [row.userId] : [])))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, email: true },
    });
    const emails = new Map(users.map((user) => [user.id, user.email]));
    return {
      items: rows.map((row) => ({
        ...row,
        userEmail: row.userId ? (emails.get(row.userId) ?? null) : null,
      })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
