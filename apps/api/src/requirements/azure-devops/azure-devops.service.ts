import { BadRequestException, Injectable } from '@nestjs/common';
import { AZURE_IMPORT_MAX_ITEMS, REQUIREMENT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  AzureConnection,
  AzureConnectionData,
  AzureImportInput,
  AzureImportResult,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../../prisma/prisma.service';
import { CryptoService } from '../../common/crypto/crypto.service';
import { RequirementsService } from '../requirements.service';
import { AzureDevOpsClient } from './azure-devops.client';

@Injectable()
export class AzureDevOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly requirements: RequirementsService,
  ) {}

  async getConnection(projectId: string): Promise<AzureConnection> {
    const row = await this.prisma.azureDevOpsConnection.findUnique({ where: { projectId } });
    return row
      ? { organizationUrl: row.organizationUrl, azureProject: row.azureProject, hasPat: true }
      : null;
  }

  async saveConnection(projectId: string, data: AzureConnectionData): Promise<AzureConnection> {
    const existing = await this.prisma.azureDevOpsConnection.findUnique({ where: { projectId } });
    if (!existing && !data.pat)
      throw new BadRequestException(REQUIREMENT_MESSAGES.azurePatRequired);

    const fields = {
      organizationUrl: data.organizationUrl,
      azureProject: data.azureProject,
      ...(data.pat ? { patEncrypted: this.crypto.encrypt(data.pat) } : {}),
    };
    await this.prisma.azureDevOpsConnection.upsert({
      where: { projectId },
      create: { ...fields, projectId, patEncrypted: this.crypto.encrypt(data.pat ?? '') },
      update: fields,
    });
    return this.getConnection(projectId);
  }

  async import(projectId: string, input: AzureImportInput): Promise<AzureImportResult> {
    const client = await this.client(projectId);
    const ids = input.mode === 'ids' ? input.ids : await client.queryIds(input.wiql);
    const uniqueIds = [...new Set(ids)].slice(0, AZURE_IMPORT_MAX_ITEMS);
    const { items, skipped } = await client.getStories(uniqueIds);
    const { created, updated, requirements } = await this.requirements.upsertExternal(
      projectId,
      items,
    );
    return { created, updated, skipped, requirements };
  }

  private async client(projectId: string): Promise<AzureDevOpsClient> {
    const row = await this.prisma.azureDevOpsConnection.findUnique({ where: { projectId } });
    if (!row) throw new BadRequestException(REQUIREMENT_MESSAGES.azureNotConnected);
    return new AzureDevOpsClient({
      organizationUrl: row.organizationUrl,
      azureProject: row.azureProject,
      pat: this.crypto.decrypt(row.patEncrypted),
    });
  }
}
