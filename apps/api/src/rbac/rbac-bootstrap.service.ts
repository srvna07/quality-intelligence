import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PERMISSION_KEYS } from '@quality-intelligence/shared/tokens';
import { PrismaService } from '../prisma/prisma.service';
import { pruneUnknownPermissions, syncSystemRoles } from './system-roles';

/** Keeps every organisation's system roles in line with the permission catalogue. */
@Injectable()
export class RbacBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(RbacBootstrapService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const organizations = await this.prisma.organization.findMany({ select: { id: true } });
    for (const { id } of organizations) {
      await this.prisma.$transaction((tx) => syncSystemRoles(tx, id));
    }
    const pruned = await pruneUnknownPermissions(this.prisma, PERMISSION_KEYS);
    if (pruned) this.logger.log(`Removed ${pruned} retired permission grants`);
  }
}
