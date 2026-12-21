import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AZURE_IMPORT_MAX_ITEMS,
  AZURE_STORY_TYPES,
  REQUIREMENT_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import {
  azureConfigSchema,
  type AzureConnection,
  type AzureConnectionData,
  type AzureImportInput,
  type AzureImportResult,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../../prisma/prisma.service';
import { AzureDevOpsConnector } from '../connectors/azure-devops.connector';
import { IntegrationsService } from '../integrations.service';

/**
 * The original single-connection Azure DevOps API, kept for existing clients. It now works on
 * the project's first Azure DevOps integration, so both APIs see the same connection.
 */
@Injectable()
export class AzureDevOpsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly connector: AzureDevOpsConnector,
  ) {}

  async getConnection(projectId: string): Promise<AzureConnection> {
    const row = await this.primary(projectId);
    if (!row) return null;
    const config = azureConfigSchema.parse(row.config);
    return {
      organizationUrl: config.organizationUrl,
      azureProject: config.azureProject,
      hasPat: Boolean(row.secretEncrypted),
    };
  }

  async saveConnection(projectId: string, data: AzureConnectionData): Promise<AzureConnection> {
    const existing = await this.primary(projectId);
    const config = { organizationUrl: data.organizationUrl, azureProject: data.azureProject };
    // The original API saved without contacting Azure; keep that so existing scripts still work.
    if (existing) {
      await this.integrations.update(
        projectId,
        existing.id,
        { config, token: data.pat ?? undefined },
        { verify: false },
      );
    } else {
      if (!data.pat) throw new BadRequestException(REQUIREMENT_MESSAGES.azurePatRequired);
      await this.integrations.create(
        projectId,
        {
          provider: 'azure_devops',
          config: azureConfigSchema.parse({
            ...config,
            workItemTypes: ['User Story', 'Product Backlog Item'],
          }),
          token: data.pat,
        },
        { verify: false },
      );
    }
    return this.getConnection(projectId);
  }

  /** Imports user stories by query or ids; other work item types are skipped, as before. */
  async import(projectId: string, input: AzureImportInput): Promise<AzureImportResult> {
    const row = await this.primary(projectId);
    if (!row) throw new BadRequestException(REQUIREMENT_MESSAGES.azureNotConnected);
    const resolved = await this.integrations.resolve(projectId, row.id);
    const config = azureConfigSchema.parse(row.config);
    const ids =
      input.mode === 'ids'
        ? input.ids
        : await this.integrations.check('azure_devops', () =>
            this.connector.queryIds(config, resolved.secret, input.wiql),
          );
    const uniqueIds = [...new Set(ids)].slice(0, AZURE_IMPORT_MAX_ITEMS);
    const result = await this.integrations.syncWith(resolved, {
      state: 'all',
      ids: uniqueIds,
      workItemTypes: [...AZURE_STORY_TYPES],
      includeComments: true,
      maxItems: AZURE_IMPORT_MAX_ITEMS,
    });
    return {
      created: result.created,
      updated: result.updated,
      skipped: result.skipped,
      requirements: result.requirements,
    };
  }

  private primary(projectId: string) {
    return this.prisma.integration.findFirst({
      where: { projectId, provider: 'azure_devops' },
      orderBy: { createdAt: 'asc' },
    });
  }
}
