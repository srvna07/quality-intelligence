import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Integration as IntegrationRow } from '@prisma/client';
import {
  INTEGRATION_MESSAGES,
  INTEGRATION_PROVIDER_LABELS,
  type IntegrationProvider,
} from '@quality-intelligence/shared/tokens';
import {
  azureConfigSchema,
  githubConfigSchema,
  type AzureConfig,
  type ConnectionTestResult,
  type CreateIntegrationInput,
  type GithubConfig,
  type Integration,
  type RemoteContainer,
  type Requirement,
  type SyncResult,
} from '@quality-intelligence/shared/types';
import { z } from 'zod';
import { CryptoService } from '../common/crypto/crypto.service';
import { errorSummary } from '../common/utils/error-summary.util';
import { PrismaService } from '../prisma/prisma.service';
import { RequirementsService } from '../requirements/requirements.service';
import { AzureDevOpsConnector } from './connectors/azure-devops.connector';
import type { TrackerConnector, WorkItemQuery } from './connectors/connector.types';
import { GithubConnector } from './connectors/github.connector';
import { ExternalApiError } from './external-http';
import {
  containersInputSchema,
  createIntegrationInputSchema,
  syncInputSchema,
  testDraftInputSchema,
  updateIntegrationInputSchema,
} from '@quality-intelligence/shared/types';

type ProviderConfig = GithubConfig | AzureConfig;

const UNVERIFIED_MESSAGE = 'Saved without a connection test. Use Test connection to check it.';

const summarySchema = z
  .object({
    fetched: z.number(),
    created: z.number(),
    updated: z.number(),
    skipped: z.number(),
    truncated: z.boolean(),
  })
  .nullable()
  .catch(null);

/** A ready-to-use connection: the connector, its parsed config and the decrypted token. */
export interface ResolvedIntegration {
  row: IntegrationRow;
  connector: TrackerConnector<ProviderConfig>;
  config: ProviderConfig;
  secret: string;
}

/**
 * Owns every tracker connection: encrypted tokens, connection checks, sync into requirements
 * and the translation of tracker failures into clear API errors. The connectors stay thin.
 */
@Injectable()
export class IntegrationsService {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly requirements: RequirementsService,
    private readonly github: GithubConnector,
    private readonly azure: AzureDevOpsConnector,
  ) {}

  connector(provider: IntegrationProvider): TrackerConnector<ProviderConfig> {
    return (provider === 'github' ? this.github : this.azure) as TrackerConnector<ProviderConfig>;
  }

  parseConfig(provider: IntegrationProvider, config: unknown): ProviderConfig {
    return provider === 'github'
      ? githubConfigSchema.parse(config)
      : azureConfigSchema.parse(config);
  }

  async list(projectId: string): Promise<Integration[]> {
    const rows = await this.prisma.integration.findMany({
      where: { projectId },
      orderBy: [{ provider: 'asc' }, { createdAt: 'asc' }],
    });
    const counts = await this.prisma.requirement.groupBy({
      by: ['integrationId'],
      where: { projectId, integrationId: { in: rows.map((row) => row.id) } },
      _count: { _all: true },
    });
    const byId = new Map(counts.map((row) => [row.integrationId, row._count._all]));
    return rows.map((row) => this.toIntegration(row, byId.get(row.id) ?? 0));
  }

  async get(projectId: string, integrationId: string): Promise<Integration> {
    const row = await this.findRow(projectId, integrationId);
    const count = await this.prisma.requirement.count({ where: { integrationId } });
    return this.toIntegration(row, count);
  }

  /** Checks the credentials first, so a saved integration always worked at least once. */
  async create(
    projectId: string,
    input: z.output<typeof createIntegrationInputSchema>,
    { verify = true }: { verify?: boolean } = {},
  ): Promise<Integration> {
    const connector = this.connector(input.provider);
    const config = input.config as ProviderConfig;
    const test: ConnectionTestResult = verify
      ? await this.check(input.provider, () => connector.testConnection(config, input.token))
      : { ok: true, accountName: null, message: UNVERIFIED_MESSAGE, permissions: [] };
    if (!test.ok) throw new BadRequestException(test.message);
    try {
      const row = await this.prisma.integration.create({
        data: {
          projectId,
          provider: input.provider,
          name: input.name ?? connector.defaultName(config),
          config: config as unknown as Prisma.InputJsonValue,
          externalKey: connector.externalKey(config),
          secretEncrypted: this.crypto.encrypt(input.token),
          status: 'connected',
          statusMessage: test.message,
          accountName: test.accountName,
          lastCheckedAt: new Date(),
        },
      });
      return this.toIntegration(row, 0);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(INTEGRATION_MESSAGES.alreadyExists);
      }
      throw error;
    }
  }

  async update(
    projectId: string,
    integrationId: string,
    input: z.output<typeof updateIntegrationInputSchema>,
    { verify = true }: { verify?: boolean } = {},
  ): Promise<Integration> {
    const row = await this.findRow(projectId, integrationId);
    const config = input.config
      ? this.parseConfig(row.provider, { ...(row.config as object), ...input.config })
      : this.parseConfig(row.provider, row.config);
    const connector = this.connector(row.provider);
    const externalKey = connector.externalKey(config);
    const secret = input.token ?? this.secretOf(row);
    const remoteChanged = externalKey !== row.externalKey || Boolean(input.token);
    let status: Pick<IntegrationRow, 'status' | 'statusMessage' | 'accountName' | 'lastCheckedAt'> =
      row;
    if (remoteChanged && !verify) {
      status = { ...status, status: 'connected', statusMessage: UNVERIFIED_MESSAGE };
    } else if (remoteChanged) {
      if (!secret) throw new BadRequestException(INTEGRATION_MESSAGES.tokenRequired);
      const test = await this.check(row.provider, () => connector.testConnection(config, secret));
      if (!test.ok) throw new BadRequestException(test.message);
      status = {
        status: 'connected',
        statusMessage: test.message,
        accountName: test.accountName,
        lastCheckedAt: new Date(),
      };
    }
    try {
      await this.prisma.integration.update({
        where: { id: row.id },
        data: {
          name: input.name ?? row.name,
          config: config as unknown as Prisma.InputJsonValue,
          externalKey,
          ...(input.token ? { secretEncrypted: this.crypto.encrypt(input.token) } : {}),
          ...status,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(INTEGRATION_MESSAGES.alreadyExists);
      }
      throw error;
    }
    return this.get(projectId, integrationId);
  }

  /** Tests a saved integration and records the outcome. */
  async test(projectId: string, integrationId: string): Promise<ConnectionTestResult> {
    const resolved = await this.resolve(projectId, integrationId);
    let result: ConnectionTestResult;
    try {
      result = await this.check(resolved.row.provider, () =>
        resolved.connector.testConnection(resolved.config, resolved.secret),
      );
    } catch (error) {
      const message = error instanceof HttpException ? String(error.message) : 'Connection failed';
      result = { ok: false, accountName: null, message, permissions: [] };
    }
    await this.prisma.integration.update({
      where: { id: integrationId },
      data: {
        status: result.ok ? 'connected' : 'error',
        statusMessage: result.message,
        accountName: result.accountName ?? resolved.row.accountName,
        lastCheckedAt: new Date(),
      },
    });
    return result;
  }

  /** Tests credentials typed in the connect dialog without saving them. */
  async testDraft(input: z.output<typeof testDraftInputSchema>): Promise<ConnectionTestResult> {
    const connector = this.connector(input.provider);
    try {
      return await this.check(input.provider, () =>
        connector.testConnection(input.config as ProviderConfig, input.token),
      );
    } catch (error) {
      const message = error instanceof HttpException ? String(error.message) : 'Connection failed';
      return { ok: false, accountName: null, message, permissions: [] };
    }
  }

  async containers(input: z.output<typeof containersInputSchema>): Promise<RemoteContainer[]> {
    const connector = this.connector(input.provider);
    const scope: Record<string, string> =
      input.provider === 'azure_devops' ? { organizationUrl: input.organizationUrl } : {};
    return this.check(input.provider, () => connector.listContainers(input.token, scope));
  }

  async disconnect(projectId: string, integrationId: string): Promise<Integration> {
    await this.findRow(projectId, integrationId);
    await this.prisma.integration.update({
      where: { id: integrationId },
      data: {
        secretEncrypted: null,
        status: 'disconnected',
        statusMessage: 'Disconnected. The token was deleted.',
      },
    });
    return this.get(projectId, integrationId);
  }

  async reconnect(projectId: string, integrationId: string, token: string): Promise<Integration> {
    return this.update(projectId, integrationId, { token });
  }

  /** Removes the connection. Synced requirements stay and keep their links. */
  async remove(projectId: string, integrationId: string): Promise<void> {
    await this.findRow(projectId, integrationId);
    await this.prisma.integration.delete({ where: { id: integrationId } });
  }

  async sync(
    projectId: string,
    integrationId: string,
    input: z.output<typeof syncInputSchema>,
  ): Promise<SyncResult> {
    const resolved = await this.resolve(projectId, integrationId);
    const query: WorkItemQuery = {
      state: input.state,
      since: input.since,
      workItemTypes: input.workItemTypes,
      ids: input.ids,
      includeComments: input.includeComments,
      maxItems: input.maxItems,
    };
    const result = await this.syncWith(resolved, query);
    return {
      fetched: result.fetched,
      created: result.created,
      updated: result.updated,
      skipped: result.skipped,
      truncated: result.truncated,
    };
  }

  async syncWith(
    resolved: ResolvedIntegration,
    query: WorkItemQuery,
  ): Promise<SyncResult & { requirements: Requirement[] }> {
    const { row } = resolved;
    try {
      const page = await this.check(row.provider, () =>
        resolved.connector.fetchWorkItems(resolved.config, resolved.secret, query),
      );
      const upserted = await this.requirements.upsertExternal(
        row.projectId,
        row.id,
        row.provider,
        page.items,
      );
      const result = {
        fetched: page.items.length,
        created: upserted.created,
        updated: upserted.updated,
        skipped: page.skipped,
        truncated: page.truncated,
      };
      await this.prisma.integration.update({
        where: { id: row.id },
        data: {
          lastSyncedAt: new Date(),
          lastSyncSummary: result,
          status: 'connected',
        },
      });
      return { ...result, requirements: upserted.requirements };
    } catch (error) {
      await this.prisma.integration
        .update({
          where: { id: row.id },
          data: {
            status: 'error',
            statusMessage: error instanceof HttpException ? String(error.message) : 'Sync failed',
          },
        })
        .catch(() => undefined);
      throw error;
    }
  }

  /** Loads an integration with its decrypted token, refusing disconnected ones. */
  async resolve(projectId: string, integrationId: string): Promise<ResolvedIntegration> {
    const row = await this.findRow(projectId, integrationId);
    const secret = this.secretOf(row);
    if (!secret) throw new BadRequestException(INTEGRATION_MESSAGES.disconnected);
    return {
      row,
      connector: this.connector(row.provider),
      config: this.parseConfig(row.provider, row.config),
      secret,
    };
  }

  /**
   * Runs a connector call and turns tracker failures into API errors that say what to fix.
   * 502 means the tracker refused or failed; 429 means its rate limit was reached.
   */
  async check<T>(provider: IntegrationProvider, call: () => Promise<T>): Promise<T> {
    const label = INTEGRATION_PROVIDER_LABELS[provider];
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof ExternalApiError)) throw error;
      this.logger.warn(`${label} call failed: ${error.kind} (${error.status ?? 'no status'})`);
      switch (error.kind) {
        case 'auth':
          throw new BadGatewayException(INTEGRATION_MESSAGES.rejected(label));
        case 'not_found':
          throw new BadGatewayException(INTEGRATION_MESSAGES.notFoundRemote(label));
        case 'rate_limited':
          throw new HttpException(
            INTEGRATION_MESSAGES.rateLimited(label, error.retryAfterSeconds),
            HttpStatus.TOO_MANY_REQUESTS,
          );
        case 'invalid':
          throw new BadGatewayException(`${label} rejected the request: ${error.message}`);
        default:
          throw new BadGatewayException(INTEGRATION_MESSAGES.unavailable(label));
      }
    }
  }

  private secretOf(row: IntegrationRow): string | null {
    if (!row.secretEncrypted) return null;
    try {
      return this.crypto.decrypt(row.secretEncrypted);
    } catch (error) {
      this.logger.error(
        `Integration ${row.id} token could not be decrypted (${errorSummary(error)})`,
      );
      return null;
    }
  }

  private async findRow(projectId: string, integrationId: string): Promise<IntegrationRow> {
    const row = await this.prisma.integration.findFirst({
      where: { id: integrationId, projectId },
    });
    if (!row) throw new NotFoundException(INTEGRATION_MESSAGES.notFound);
    return row;
  }

  private toIntegration(row: IntegrationRow, workItemCount: number): Integration {
    const connector = this.connector(row.provider);
    let webUrl: string | null;
    try {
      webUrl = connector.webUrl(this.parseConfig(row.provider, row.config));
    } catch {
      webUrl = null;
    }
    return {
      id: row.id,
      projectId: row.projectId,
      provider: row.provider,
      name: row.name,
      config: row.config as Record<string, unknown>,
      externalKey: row.externalKey,
      hasToken: Boolean(row.secretEncrypted),
      status: row.status,
      statusMessage: row.statusMessage,
      accountName: row.accountName,
      lastCheckedAt: row.lastCheckedAt,
      lastSyncedAt: row.lastSyncedAt,
      lastSyncSummary: summarySchema.parse(row.lastSyncSummary),
      workItemCount,
      webUrl,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}

export type { CreateIntegrationInput };
