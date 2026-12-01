import { BadGatewayException, Logger } from '@nestjs/common';
import { z } from 'zod';
import {
  AZURE_STORY_TYPES,
  REQUIREMENT_MAX_TAGS,
  REQUIREMENT_MESSAGES,
  REQUIREMENT_TAG_MAX_LENGTH,
  REQUIREMENT_TEXT_MAX_LENGTH,
  REQUIREMENT_TITLE_MAX_LENGTH,
} from '@quality-intelligence/shared/tokens';
import {
  AZURE_API_VERSION,
  AZURE_DEFAULT_PRIORITY,
  AZURE_FIELDS,
  AZURE_PRIORITY_MAP,
  AZURE_REQUEST_TIMEOUT_MS,
  AZURE_TAG_SEPARATOR,
} from '../../common/constants';
import { errorSummary } from '../../common/utils/error-summary.util';
import { htmlToText } from '../../common/utils/html-text.util';
import type { ExternalRequirement } from '../requirements.service';

export interface AzureConnectionSecrets {
  organizationUrl: string;
  azureProject: string;
  pat: string;
}

const wiqlResponseSchema = z.object({
  workItems: z.array(z.object({ id: z.number().int() })),
});

const workItemsResponseSchema = z.object({
  value: z.array(
    z.object({
      id: z.number().int(),
      fields: z.record(z.unknown()),
    }),
  ),
});

const fieldText = (fields: Record<string, unknown>, name: string) => {
  const value = fields[name];
  return typeof value === 'string' ? value : '';
};

export class AzureDevOpsClient {
  private readonly logger = new Logger(AzureDevOpsClient.name);
  private readonly projectUrl: string;

  constructor(private readonly connection: AzureConnectionSecrets) {
    this.projectUrl = `${connection.organizationUrl}/${encodeURIComponent(connection.azureProject)}`;
  }

  async queryIds(wiql: string): Promise<number[]> {
    const body = await this.post('_apis/wit/wiql', { query: wiql });
    return wiqlResponseSchema.parse(body).workItems.map((item) => item.id);
  }

  async getStories(ids: number[]): Promise<{ items: ExternalRequirement[]; skipped: number }> {
    if (ids.length === 0) return { items: [], skipped: 0 };
    const body = await this.post('_apis/wit/workitemsbatch', {
      ids,
      fields: Object.values(AZURE_FIELDS),
    });
    const workItems = workItemsResponseSchema.parse(body).value;
    const stories = workItems.filter((item) =>
      (AZURE_STORY_TYPES as readonly string[]).includes(fieldText(item.fields, AZURE_FIELDS.type)),
    );
    return {
      items: stories.map((item) => this.toRequirement(item.id, item.fields)),
      skipped: ids.length - stories.length,
    };
  }

  private toRequirement(id: number, fields: Record<string, unknown>): ExternalRequirement {
    const priority = fields[AZURE_FIELDS.priority];
    return {
      externalId: String(id),
      externalUrl: `${this.projectUrl}/_workitems/edit/${id}`,
      title: fieldText(fields, AZURE_FIELDS.title).slice(0, REQUIREMENT_TITLE_MAX_LENGTH),
      description: htmlToText(fieldText(fields, AZURE_FIELDS.description)).slice(
        0,
        REQUIREMENT_TEXT_MAX_LENGTH,
      ),
      acceptanceCriteria: htmlToText(fieldText(fields, AZURE_FIELDS.acceptanceCriteria)).slice(
        0,
        REQUIREMENT_TEXT_MAX_LENGTH,
      ),
      priority:
        typeof priority === 'number'
          ? (AZURE_PRIORITY_MAP[priority] ?? AZURE_DEFAULT_PRIORITY)
          : AZURE_DEFAULT_PRIORITY,
      tags: fieldText(fields, AZURE_FIELDS.tags)
        .split(AZURE_TAG_SEPARATOR)
        .map((tag) => tag.trim().slice(0, REQUIREMENT_TAG_MAX_LENGTH))
        .filter(Boolean)
        .slice(0, REQUIREMENT_MAX_TAGS),
    };
  }

  private async post(path: string, payload: unknown): Promise<unknown> {
    const url = `${this.projectUrl}/${path}?api-version=${AZURE_API_VERSION}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`:${this.connection.pat}`).toString('base64')}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        redirect: 'manual',
        signal: AbortSignal.timeout(AZURE_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.warn(`Azure DevOps request failed: ${errorSummary(error)}`);
      throw new BadGatewayException(REQUIREMENT_MESSAGES.azureUnavailable);
    }

    const isJson = response.headers.get('content-type')?.includes('application/json');
    if (!response.ok || !isJson) {
      this.logger.warn(`Azure DevOps responded with status ${response.status}`);
      throw new BadGatewayException(REQUIREMENT_MESSAGES.azureRejected);
    }
    return response.json();
  }
}
