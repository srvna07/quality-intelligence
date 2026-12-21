import { Injectable, Logger } from '@nestjs/common';
import {
  INTEGRATION_COMMENTS_MAX,
  REQUIREMENT_MAX_TAGS,
  REQUIREMENT_TAG_MAX_LENGTH,
  REQUIREMENT_TEXT_MAX_LENGTH,
  REQUIREMENT_TITLE_MAX_LENGTH,
  type RequirementPriority,
} from '@quality-intelligence/shared/tokens';
import type {
  AzureConfig,
  ConnectionTestResult,
  RemoteContainer,
  WorkItemRelation,
} from '@quality-intelligence/shared/types';
import {
  AZURE_API_VERSION,
  AZURE_DEFAULT_PRIORITY,
  AZURE_FIELDS,
  AZURE_PRIORITY_MAP,
  AZURE_REQUEST_TIMEOUT_MS,
  AZURE_TAG_SEPARATOR,
} from '../../common/constants';
import { htmlToText } from '../../common/utils/html-text.util';
import { ExternalApiError, externalRequest, mapLimit } from '../external-http';
import type {
  BugReport,
  CreatedBug,
  ExternalBug,
  ExternalWorkItem,
  TrackerConnector,
  WorkItemPage,
  WorkItemQuery,
} from './connector.types';
import { searchTerms } from './github.connector';

interface AzureWorkItem {
  id: number;
  fields: Record<string, unknown>;
  relations?: { rel: string; url: string; attributes?: { name?: string } }[];
  _links?: { html?: { href?: string } };
}

const BATCH_SIZE = 200;
const CONCURRENCY = 5;
const COMMENTS_API_VERSION = '7.1-preview.4';
const CLOSED_STATES = ['Closed', 'Done', 'Removed', 'Resolved', 'Completed'];
const FIELD = {
  ...AZURE_FIELDS,
  state: 'System.State',
  changedDate: 'System.ChangedDate',
  reproSteps: 'Microsoft.VSTS.TCM.ReproSteps',
  severity: 'Microsoft.VSTS.Common.Severity',
  areaPath: 'System.AreaPath',
} as const;
const RELATION_NAMES: Record<string, string> = {
  'System.LinkTypes.Hierarchy-Reverse': 'parent',
  'System.LinkTypes.Hierarchy-Forward': 'child',
  'System.LinkTypes.Related': 'related',
  'System.LinkTypes.Duplicate-Forward': 'duplicate',
  'System.LinkTypes.Duplicate-Reverse': 'duplicate of',
  'Microsoft.VSTS.Common.TestedBy-Forward': 'tested by',
};
const SEVERITY_VALUES: Record<BugReport['severity'], string> = {
  critical: '1 - Critical',
  high: '2 - High',
  medium: '3 - Medium',
  low: '4 - Low',
};
const PRIORITY_VALUES: Record<RequirementPriority, number> = {
  critical: 1,
  high: 2,
  medium: 3,
  low: 4,
};
const WORK_ITEM_ID = /\/workItems\/(\d+)$/i;

const text = (fields: Record<string, unknown>, name: string) => {
  const value = fields[name];
  return typeof value === 'string' ? value : '';
};

/** Escapes a value for a single-quoted WIQL string. */
export const wiqlString = (value: string) => `'${value.replace(/'/g, "''")}'`;

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const reproStepsHtml = (bug: BugReport) =>
  [
    `<p>${escapeHtml(bug.summary)}</p>`,
    '<p><b>Steps to reproduce</b></p>',
    `<ol>${bug.stepsToReproduce.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>`,
    `<p><b>Expected result</b><br>${escapeHtml(bug.expectedResult || 'Not stated')}</p>`,
    `<p><b>Actual result</b><br>${escapeHtml(bug.actualResult || 'Not stated')}</p>`,
    ...(bug.sourceExternalId
      ? [
          `<p><b>Source requirement</b><br>#${escapeHtml(bug.sourceExternalId)}${
            bug.sourceTitle ? ` ${escapeHtml(bug.sourceTitle)}` : ''
          }</p>`,
        ]
      : []),
    ...(bug.context.length
      ? [
          `<p><b>Context</b></p><ul>${bug.context.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>`,
        ]
      : []),
    `<p><i>Raised by Quality Intelligence after review. Reference: ${escapeHtml(bug.reference)}</i></p>`,
  ].join('');

/**
 * Azure DevOps Boards over its REST API (7.1) with a personal access token. Supports Epics,
 * Features, User Stories, Product Backlog Items, Tasks and Bugs, their comments and links.
 */
@Injectable()
export class AzureDevOpsConnector implements TrackerConnector<AzureConfig> {
  readonly provider = 'azure_devops' as const;
  private readonly logger = new Logger(AzureDevOpsConnector.name);

  externalKey(config: AzureConfig): string {
    return `${config.organizationUrl}|${config.azureProject}`;
  }

  webUrl(config: AzureConfig): string {
    return `${config.organizationUrl}/${encodeURIComponent(config.azureProject)}`;
  }

  defaultName(config: AzureConfig): string {
    const organization = config.organizationUrl.split('/').pop()?.split('.')[0] ?? '';
    return `${organization}/${config.azureProject}`;
  }

  async testConnection(config: AzureConfig, secret: string): Promise<ConnectionTestResult> {
    const project = await this.request<{ name: string; state?: string }>(
      secret,
      `${config.organizationUrl}/_apis/projects/${encodeURIComponent(config.azureProject)}`,
    );
    const identity = await this.request<{
      authenticatedUser?: { providerDisplayName?: string };
    }>(secret, `${config.organizationUrl}/_apis/connectionData`, 'GET', undefined, '7.1-preview')
      .then((response) => response.body.authenticatedUser?.providerDisplayName ?? null)
      .catch(() => null);
    return {
      ok: true,
      accountName: identity,
      message: `Connected to ${project.body.name}${identity ? ` as ${identity}` : ''}.`,
      permissions: ['work items'],
    };
  }

  async listContainers(secret: string, scope: Record<string, string>): Promise<RemoteContainer[]> {
    const organizationUrl = scope.organizationUrl;
    const projects: RemoteContainer[] = [];
    let continuation: string | null = null;
    do {
      const query: string = continuation
        ? `&continuationToken=${encodeURIComponent(continuation)}`
        : '';
      const page = await this.request<{
        value: { name: string; description?: string }[];
      }>(
        secret,
        `${organizationUrl}/_apis/projects`,
        'GET',
        undefined,
        AZURE_API_VERSION,
        `$top=100${query}`,
      );
      projects.push(
        ...page.body.value.map((project) => ({
          key: project.name,
          name: project.name,
          description: project.description ?? null,
          url: `${organizationUrl}/${encodeURIComponent(project.name)}`,
        })),
      );
      continuation = page.headers.get('x-ms-continuationtoken');
    } while (continuation && projects.length < 500);
    return projects;
  }

  async fetchWorkItems(
    config: AzureConfig,
    secret: string,
    query: WorkItemQuery,
  ): Promise<WorkItemPage> {
    const types = query.workItemTypes?.length ? query.workItemTypes : config.workItemTypes;
    let ids: number[];
    let truncated = false;
    if (query.ids?.length) {
      ids = [...new Set(query.ids)].slice(0, query.maxItems);
    } else {
      ids = await this.queryIds(
        config,
        secret,
        this.buildWiql(config, types, query),
        query.maxItems + 1,
      );
      truncated = ids.length > query.maxItems;
      ids = ids.slice(0, query.maxItems);
    }
    const raw = await this.getWorkItems(config, secret, ids);
    const wanted = raw.filter((item) => types.includes(text(item.fields, FIELD.type)));
    const items = await mapLimit(wanted, CONCURRENCY, (item) =>
      this.toWorkItem(config, secret, item, query.includeComments),
    );
    return { items, skipped: ids.length - wanted.length, truncated };
  }

  /** Runs a WIQL query and returns the matching ids, newest first. */
  async queryIds(
    config: AzureConfig,
    secret: string,
    wiql: string,
    top?: number,
  ): Promise<number[]> {
    const response = await this.request<{ workItems: { id: number }[] }>(
      secret,
      `${this.webUrl(config)}/_apis/wit/wiql`,
      'POST',
      { query: wiql },
      AZURE_API_VERSION,
      top ? `$top=${top}` : undefined,
    );
    return response.body.workItems.map((item) => item.id);
  }

  async searchBugs(
    config: AzureConfig,
    secret: string,
    textToMatch: string,
    limit: number,
  ): Promise<ExternalBug[]> {
    const terms = searchTerms(textToMatch, 4);
    if (terms.length === 0) return [];
    const titleMatch = terms
      .map((term) => `[System.Title] CONTAINS ${wiqlString(term)}`)
      .join(' OR ');
    const wiql = `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND [System.WorkItemType] = 'Bug' AND (${titleMatch}) ORDER BY [System.ChangedDate] DESC`;
    const ids = await this.queryIds(config, secret, wiql, limit);
    const items = await this.getWorkItems(config, secret, ids);
    return items.map((item) => this.toBug(config, item));
  }

  async getBug(config: AzureConfig, secret: string, number: number): Promise<ExternalBug> {
    const [item] = await this.getWorkItems(config, secret, [number]);
    if (!item) throw new ExternalApiError('not_found', 404);
    return this.toBug(config, item);
  }

  async createBug(config: AzureConfig, secret: string, bug: BugReport): Promise<CreatedBug> {
    const operations: { op: 'add'; path: string; value: unknown }[] = [
      { op: 'add', path: `/fields/${FIELD.title}`, value: bug.title },
      { op: 'add', path: `/fields/${FIELD.reproSteps}`, value: reproStepsHtml(bug) },
      { op: 'add', path: `/fields/${FIELD.priority}`, value: PRIORITY_VALUES[bug.priority] },
      { op: 'add', path: `/fields/${FIELD.tags}`, value: 'quality-intelligence' },
    ];
    if (config.areaPath) {
      operations.push({ op: 'add', path: `/fields/${FIELD.areaPath}`, value: config.areaPath });
    }
    if (bug.sourceExternalId) {
      operations.push({
        op: 'add',
        path: '/relations/-',
        value: {
          rel: 'System.LinkTypes.Related',
          url: `${config.organizationUrl}/_apis/wit/workItems/${bug.sourceExternalId}`,
          attributes: { comment: 'Defect found by Quality Intelligence' },
        },
      });
    }
    const withSeverity = [
      ...operations,
      {
        op: 'add' as const,
        path: `/fields/${FIELD.severity}`,
        value: SEVERITY_VALUES[bug.severity],
      },
    ];

    // Processes differ: Basic has no Bug type (it uses Issue) and some have no Severity field.
    const attempts: { type: string; body: typeof operations }[] = [
      { type: 'Bug', body: withSeverity },
      { type: 'Bug', body: operations },
      { type: 'Issue', body: operations },
    ];
    let lastError: unknown = null;
    for (const attempt of attempts) {
      try {
        const created = await this.request<AzureWorkItem>(
          secret,
          `${this.webUrl(config)}/_apis/wit/workitems/$${attempt.type}`,
          'POST',
          attempt.body,
          AZURE_API_VERSION,
          undefined,
          'application/json-patch+json',
        );
        return {
          externalId: String(created.body.id),
          url:
            created.body._links?.html?.href ??
            `${this.webUrl(config)}/_workitems/edit/${created.body.id}`,
        };
      } catch (error) {
        const retryable =
          error instanceof ExternalApiError &&
          (error.kind === 'invalid' || error.kind === 'not_found');
        if (!retryable) throw error;
        lastError = error;
      }
    }
    throw lastError;
  }

  private buildWiql(config: AzureConfig, types: string[], query: WorkItemQuery): string {
    const conditions = [
      '[System.TeamProject] = @project',
      `[System.WorkItemType] IN (${types.map(wiqlString).join(', ')})`,
    ];
    if (query.state === 'open') {
      conditions.push(`[System.State] NOT IN (${CLOSED_STATES.map(wiqlString).join(', ')})`);
    } else if (query.state === 'closed') {
      conditions.push(`[System.State] IN (${CLOSED_STATES.map(wiqlString).join(', ')})`);
    }
    if (query.since) {
      conditions.push(
        `[System.ChangedDate] >= ${wiqlString(query.since.toISOString().slice(0, 10))}`,
      );
    }
    if (config.areaPath) conditions.push(`[System.AreaPath] UNDER ${wiqlString(config.areaPath)}`);
    return `SELECT [System.Id] FROM WorkItems WHERE ${conditions.join(' AND ')} ORDER BY [System.ChangedDate] DESC`;
  }

  private async getWorkItems(
    config: AzureConfig,
    secret: string,
    ids: number[],
  ): Promise<AzureWorkItem[]> {
    const items: AzureWorkItem[] = [];
    for (let start = 0; start < ids.length; start += BATCH_SIZE) {
      const chunk = ids.slice(start, start + BATCH_SIZE);
      // Relations need $expand, which Azure does not allow together with a field list.
      const response = await this.request<{ value: AzureWorkItem[] }>(
        secret,
        `${this.webUrl(config)}/_apis/wit/workitemsbatch`,
        'POST',
        { ids: chunk, $expand: 'Relations', errorPolicy: 'Omit' },
      );
      items.push(...response.body.value.filter((item) => item && item.fields));
    }
    return items;
  }

  private async toWorkItem(
    config: AzureConfig,
    secret: string,
    item: AzureWorkItem,
    includeComments: boolean,
  ): Promise<ExternalWorkItem> {
    const fields = item.fields;
    const type = text(fields, FIELD.type);
    const priority = fields[FIELD.priority];
    const description =
      text(fields, FIELD.description) || (type === 'Bug' ? text(fields, FIELD.reproSteps) : '');
    const comments = includeComments
      ? await this.request<{
          comments: { text?: string; createdDate?: string; createdBy?: { displayName?: string } }[];
        }>(
          secret,
          `${this.webUrl(config)}/_apis/wit/workItems/${item.id}/comments`,
          'GET',
          undefined,
          COMMENTS_API_VERSION,
          `$top=${INTEGRATION_COMMENTS_MAX}`,
        )
          .then((response) => response.body.comments ?? [])
          .catch((error: unknown) => {
            this.logger.warn(
              `Comments for work item ${item.id} could not be read (${String(error)})`,
            );
            return [];
          })
      : [];

    const relations: WorkItemRelation[] = (item.relations ?? []).flatMap((relation) => {
      const match = WORK_ITEM_ID.exec(relation.url);
      if (!match) return [];
      return [
        {
          type: RELATION_NAMES[relation.rel] ?? relation.attributes?.name ?? relation.rel,
          externalId: match[1],
          title: null,
          url: `${this.webUrl(config)}/_workitems/edit/${match[1]}`,
        },
      ];
    });

    const changed = text(fields, FIELD.changedDate);
    return {
      externalId: String(item.id),
      externalUrl: `${this.webUrl(config)}/_workitems/edit/${item.id}`,
      workItemType: type,
      title: text(fields, FIELD.title).slice(0, REQUIREMENT_TITLE_MAX_LENGTH),
      description: htmlToText(description).slice(0, REQUIREMENT_TEXT_MAX_LENGTH),
      acceptanceCriteria: htmlToText(text(fields, FIELD.acceptanceCriteria)).slice(
        0,
        REQUIREMENT_TEXT_MAX_LENGTH,
      ),
      priority:
        typeof priority === 'number'
          ? (AZURE_PRIORITY_MAP[priority] ?? AZURE_DEFAULT_PRIORITY)
          : AZURE_DEFAULT_PRIORITY,
      tags: text(fields, FIELD.tags)
        .split(AZURE_TAG_SEPARATOR)
        .map((tag) => tag.trim().slice(0, REQUIREMENT_TAG_MAX_LENGTH))
        .filter(Boolean)
        .slice(0, REQUIREMENT_MAX_TAGS),
      state: text(fields, FIELD.state),
      updatedAt: changed ? new Date(changed) : null,
      comments: comments.map((comment) => ({
        author: comment.createdBy?.displayName ?? 'unknown',
        body: htmlToText(comment.text ?? '').slice(0, 4000),
        createdAt: comment.createdDate ? new Date(comment.createdDate) : null,
      })),
      relations,
    };
  }

  private toBug(config: AzureConfig, item: AzureWorkItem): ExternalBug {
    return {
      number: item.id,
      title: text(item.fields, FIELD.title),
      body: htmlToText(
        text(item.fields, FIELD.reproSteps) || text(item.fields, FIELD.description),
      ).slice(0, 1500),
      state: text(item.fields, FIELD.state),
      url: `${this.webUrl(config)}/_workitems/edit/${item.id}`,
    };
  }

  private request<T>(
    secret: string,
    url: string,
    method: 'GET' | 'POST' = 'GET',
    body?: unknown,
    apiVersion = AZURE_API_VERSION,
    extraQuery?: string,
    contentType?: string,
  ) {
    const separator = url.includes('?') ? '&' : '?';
    return externalRequest<T>(this.logger, {
      method,
      url: `${url}${separator}api-version=${apiVersion}${extraQuery ? `&${extraQuery}` : ''}`,
      body,
      contentType,
      timeoutMs: AZURE_REQUEST_TIMEOUT_MS,
      headers: { Authorization: `Basic ${Buffer.from(`:${secret}`).toString('base64')}` },
    });
  }
}
