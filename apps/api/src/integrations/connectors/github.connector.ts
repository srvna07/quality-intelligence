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
  ConnectionTestResult,
  GithubConfig,
  RemoteContainer,
  WorkItemRelation,
} from '@quality-intelligence/shared/types';
import { getConfig } from '../../common/config/env.config';
import {
  ExternalApiError,
  externalRequest,
  mapLimit,
  type ExternalResponse,
} from '../external-http';
import type {
  BugReport,
  CreatedBug,
  ExternalBug,
  ExternalWorkItem,
  TrackerConnector,
  WorkItemPage,
  WorkItemQuery,
} from './connector.types';

interface GithubLabel {
  name?: string;
}

interface GithubIssue {
  number: number;
  title: string;
  body: string | null;
  state: string;
  html_url: string;
  updated_at: string | null;
  labels: (GithubLabel | string)[];
  comments?: number;
  pull_request?: unknown;
  type?: { name?: string } | null;
  sub_issues_summary?: { total?: number } | null;
}

interface GithubRepo {
  full_name: string;
  description: string | null;
  html_url: string;
  has_issues: boolean;
}

interface GithubComment {
  body: string | null;
  created_at: string | null;
  user: { login?: string } | null;
}

const PAGE_SIZE = 100;
const CONTAINER_LIMIT = 300;
const CONCURRENCY = 5;
const API_VERSION = '2022-11-28';
const NEXT_LINK = /<([^>]+)>;\s*rel="next"/;
const AC_HEADING = /^#{1,6}\s*acceptance criteria\s*:?\s*$|^\*\*acceptance criteria:?\*\*\s*$/i;
const ANY_HEADING = /^#{1,6}\s+\S|^\*\*[^*]+\*\*\s*$/;
const CHECKBOX = /^\s*[-*]\s+\[[ xX]\]\s+(.+)$/;
const ISSUE_REFERENCE = /(?:^|[\s(])#(\d{1,7})\b/g;
const PRIORITY_LABEL =
  /^(?:priority|prio|p)\s*[:/\-_ ]?\s*(critical|urgent|high|medium|normal|low|0|1|2|3|4)$/i;
const TYPE_LABELS: Record<string, string> = {
  epic: 'Epic',
  feature: 'Feature',
  enhancement: 'Feature',
  story: 'User Story',
  'user story': 'User Story',
  'user-story': 'User Story',
  task: 'Task',
  bug: 'Bug',
};
const PRIORITY_WORDS: Record<string, RequirementPriority> = {
  critical: 'critical',
  urgent: 'critical',
  '0': 'critical',
  '1': 'high',
  high: 'high',
  '2': 'medium',
  medium: 'medium',
  normal: 'medium',
  '3': 'low',
  '4': 'low',
  low: 'low',
};
const STOP_WORDS = new Set(
  'a an the and or of to in on for with is are was be not after when then it this that from by at as'.split(
    ' ',
  ),
);

const labelNames = (labels: GithubIssue['labels']) =>
  labels.map((label) => (typeof label === 'string' ? label : (label.name ?? ''))).filter(Boolean);

/** Splits an issue body into description and acceptance criteria. */
export function splitIssueBody(body: string): { description: string; acceptanceCriteria: string } {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((line) => AC_HEADING.test(line.trim()));
  if (start >= 0) {
    let end = lines.length;
    for (let index = start + 1; index < lines.length; index += 1) {
      if (ANY_HEADING.test(lines[index].trim())) {
        end = index;
        break;
      }
    }
    return {
      description: [...lines.slice(0, start), ...lines.slice(end)].join('\n').trim(),
      acceptanceCriteria: lines
        .slice(start + 1, end)
        .join('\n')
        .trim(),
    };
  }
  const checkboxes = lines.flatMap((line) => {
    const match = CHECKBOX.exec(line);
    return match ? [`- ${match[1].trim()}`] : [];
  });
  return { description: body.trim(), acceptanceCriteria: checkboxes.join('\n') };
}

export function priorityFromLabels(labels: string[]): RequirementPriority {
  for (const label of labels) {
    const match = PRIORITY_LABEL.exec(label.trim());
    if (match) return PRIORITY_WORDS[match[1].toLowerCase()] ?? 'medium';
    const word = label.trim().toLowerCase();
    if (word === 'critical' || word === 'urgent') return 'critical';
  }
  return 'medium';
}

const typeOf = (issue: GithubIssue, labels: string[]) => {
  if (issue.type?.name) return issue.type.name;
  for (const label of labels) {
    const mapped = TYPE_LABELS[label.trim().toLowerCase()];
    if (mapped) return mapped;
  }
  return 'Issue';
};

/** Distinctive words from a title, for searching. */
export function searchTerms(text: string, max = 6): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
  return [...new Set(words)].slice(0, max);
}

const issueBody = (bug: BugReport) =>
  [
    '## Summary',
    bug.summary,
    '',
    '## Steps to reproduce',
    ...bug.stepsToReproduce.map((step, index) => `${index + 1}. ${step}`),
    '',
    '## Expected result',
    bug.expectedResult || '_Not stated_',
    '',
    '## Actual result',
    bug.actualResult || '_Not stated_',
    '',
    `**Severity:** ${bug.severity} · **Priority:** ${bug.priority}`,
    ...(bug.sourceExternalId
      ? [
          '',
          `**Source requirement:** #${bug.sourceExternalId}${bug.sourceTitle ? ` (${bug.sourceTitle})` : ''}`,
        ]
      : []),
    ...(bug.context.length ? ['', '## Context', ...bug.context.map((line) => `- ${line}`)] : []),
    '',
    '---',
    `_Raised by Quality Intelligence after review. Reference: ${bug.reference}_`,
  ].join('\n');

@Injectable()
export class GithubConnector implements TrackerConnector<GithubConfig> {
  readonly provider = 'github' as const;
  private readonly logger = new Logger(GithubConnector.name);

  externalKey(config: GithubConfig): string {
    return `${config.owner}/${config.repo}`.toLowerCase();
  }

  webUrl(config: GithubConfig): string {
    const api = this.apiUrl();
    const web =
      api === 'https://api.github.com' ? 'https://github.com' : api.replace(/\/api\/v3$/, '');
    return `${web}/${config.owner}/${config.repo}`;
  }

  defaultName(config: GithubConfig): string {
    return `${config.owner}/${config.repo}`;
  }

  async testConnection(config: GithubConfig, secret: string): Promise<ConnectionTestResult> {
    const user = await this.get<{ login: string }>(secret, '/user');
    const repo = await this.get<{
      full_name: string;
      has_issues: boolean;
      permissions?: Record<string, boolean>;
    }>(secret, `/repos/${config.owner}/${config.repo}`);
    const scopes = user.headers.get('x-oauth-scopes');
    const permissions = Object.entries(repo.body.permissions ?? {})
      .filter(([, allowed]) => allowed)
      .map(([name]) => name);
    if (!repo.body.has_issues) {
      return {
        ok: false,
        accountName: user.body.login,
        message: `Issues are turned off for ${repo.body.full_name}. Turn them on in the repository settings.`,
        permissions,
      };
    }
    return {
      ok: true,
      accountName: user.body.login,
      message: `Connected to ${repo.body.full_name} as ${user.body.login}.${
        scopes !== null ? ` Token scopes: ${scopes || 'none'}.` : ''
      }`,
      permissions,
    };
  }

  async listContainers(secret: string): Promise<RemoteContainer[]> {
    const repos: RemoteContainer[] = [];
    let url: string | null = `${this.apiUrl()}/user/repos?per_page=${PAGE_SIZE}&sort=updated`;
    while (url && repos.length < CONTAINER_LIMIT) {
      const page: ExternalResponse<GithubRepo[]> = await this.request<GithubRepo[]>(secret, url);
      repos.push(
        ...page.body
          .filter((repo) => repo.has_issues)
          .map((repo) => ({
            key: repo.full_name,
            name: repo.full_name,
            description: repo.description,
            url: repo.html_url,
          })),
      );
      url = NEXT_LINK.exec(page.headers.get('link') ?? '')?.[1] ?? null;
    }
    return repos.slice(0, CONTAINER_LIMIT);
  }

  async fetchWorkItems(
    config: GithubConfig,
    secret: string,
    query: WorkItemQuery,
  ): Promise<WorkItemPage> {
    const repoPath = `/repos/${config.owner}/${config.repo}`;
    const issues: GithubIssue[] = [];
    let skipped = 0;
    let truncated = false;

    if (query.ids?.length) {
      for (const number of query.ids.slice(0, query.maxItems)) {
        const issue = await this.get<GithubIssue>(secret, `${repoPath}/issues/${number}`).catch(
          (error: unknown) => {
            if (error instanceof ExternalApiError && error.kind === 'not_found') return null;
            throw error;
          },
        );
        if (!issue || issue.body.pull_request) skipped += 1;
        else issues.push(issue.body);
      }
    } else {
      const params = new URLSearchParams({
        state: query.state,
        per_page: String(PAGE_SIZE),
        sort: 'updated',
        direction: 'desc',
      });
      if (query.since) params.set('since', query.since.toISOString());
      if (config.syncLabels.length === 1) params.set('labels', config.syncLabels[0]);
      let url: string | null = `${this.apiUrl()}${repoPath}/issues?${params.toString()}`;
      while (url) {
        const page: ExternalResponse<GithubIssue[]> = await this.request<GithubIssue[]>(
          secret,
          url,
        );
        for (const issue of page.body) {
          // The issues endpoint also returns pull requests; they are not work items.
          if (issue.pull_request) continue;
          const labels = labelNames(issue.labels).map((label) => label.toLowerCase());
          if (
            config.syncLabels.length > 1 &&
            !config.syncLabels.some((label) => labels.includes(label.toLowerCase()))
          ) {
            continue;
          }
          if (issues.length >= query.maxItems) {
            truncated = true;
            break;
          }
          issues.push(issue);
        }
        if (truncated) break;
        url = NEXT_LINK.exec(page.headers.get('link') ?? '')?.[1] ?? null;
      }
    }

    const items = await mapLimit(issues, CONCURRENCY, (issue) =>
      this.toWorkItem(config, secret, issue, query.includeComments),
    );
    return { items, skipped, truncated };
  }

  async searchBugs(
    config: GithubConfig,
    secret: string,
    text: string,
    limit: number,
  ): Promise<ExternalBug[]> {
    const terms = searchTerms(text);
    if (terms.length === 0) return [];
    const q = `repo:${config.owner}/${config.repo} is:issue ${terms.join(' ')}`;
    const result = await this.get<{ items: GithubIssue[] }>(
      secret,
      `/search/issues?q=${encodeURIComponent(q)}&per_page=${limit}`,
    );
    return result.body.items
      .filter((issue) => !issue.pull_request)
      .map((issue) => this.toBug(issue));
  }

  async getBug(config: GithubConfig, secret: string, number: number): Promise<ExternalBug> {
    const issue = await this.get<GithubIssue>(
      secret,
      `/repos/${config.owner}/${config.repo}/issues/${number}`,
    );
    return this.toBug(issue.body);
  }

  async createBug(config: GithubConfig, secret: string, bug: BugReport): Promise<CreatedBug> {
    const labels = [...config.bugLabels, `severity: ${bug.severity}`, `priority: ${bug.priority}`];
    const created = await this.request<GithubIssue>(
      secret,
      `${this.apiUrl()}/repos/${config.owner}/${config.repo}/issues`,
      'POST',
      { title: bug.title, body: issueBody(bug), labels },
    );
    return { externalId: String(created.body.number), url: created.body.html_url };
  }

  private async toWorkItem(
    config: GithubConfig,
    secret: string,
    issue: GithubIssue,
    includeComments: boolean,
  ): Promise<ExternalWorkItem> {
    const labels = labelNames(issue.labels);
    const { description, acceptanceCriteria } = splitIssueBody(issue.body ?? '');
    const repoPath = `/repos/${config.owner}/${config.repo}`;
    const [comments, subIssues] = await Promise.all([
      includeComments && (issue.comments ?? 0) > 0
        ? this.get<GithubComment[]>(
            secret,
            `${repoPath}/issues/${issue.number}/comments?per_page=${INTEGRATION_COMMENTS_MAX}`,
          ).then((response) => response.body)
        : Promise.resolve([] as GithubComment[]),
      (issue.sub_issues_summary?.total ?? 0) > 0
        ? this.get<GithubIssue[]>(secret, `${repoPath}/issues/${issue.number}/sub_issues`)
            .then((response) => response.body)
            .catch(() => [] as GithubIssue[])
        : Promise.resolve([] as GithubIssue[]),
    ]);

    const relations: WorkItemRelation[] = subIssues.map((child) => ({
      type: 'child',
      externalId: String(child.number),
      title: child.title,
      url: child.html_url,
    }));
    const mentioned = new Set<string>();
    for (const match of (issue.body ?? '').matchAll(ISSUE_REFERENCE)) {
      const number = match[1];
      if (number !== String(issue.number) && !relations.some((rel) => rel.externalId === number)) {
        mentioned.add(number);
      }
    }
    for (const number of mentioned) {
      relations.push({
        type: 'mentions',
        externalId: number,
        title: null,
        url: `${this.webUrl(config)}/issues/${number}`,
      });
    }

    return {
      externalId: String(issue.number),
      externalUrl: issue.html_url,
      workItemType: typeOf(issue, labels),
      title: issue.title.slice(0, REQUIREMENT_TITLE_MAX_LENGTH),
      description: description.slice(0, REQUIREMENT_TEXT_MAX_LENGTH),
      acceptanceCriteria: acceptanceCriteria.slice(0, REQUIREMENT_TEXT_MAX_LENGTH),
      priority: priorityFromLabels(labels),
      tags: labels
        .map((label) => label.slice(0, REQUIREMENT_TAG_MAX_LENGTH))
        .slice(0, REQUIREMENT_MAX_TAGS),
      state: issue.state,
      updatedAt: issue.updated_at ? new Date(issue.updated_at) : null,
      comments: comments.map((comment) => ({
        author: comment.user?.login ?? 'unknown',
        body: (comment.body ?? '').slice(0, 4000),
        createdAt: comment.created_at ? new Date(comment.created_at) : null,
      })),
      relations,
    };
  }

  private toBug(issue: GithubIssue): ExternalBug {
    return {
      number: issue.number,
      title: issue.title,
      body: (issue.body ?? '').slice(0, 1500),
      state: issue.state,
      url: issue.html_url,
    };
  }

  private apiUrl(): string {
    return getConfig().GITHUB_API_URL.replace(/\/+$/, '');
  }

  private get<T>(secret: string, path: string) {
    return this.request<T>(secret, `${this.apiUrl()}${path}`);
  }

  private request<T>(secret: string, url: string, method: 'GET' | 'POST' = 'GET', body?: unknown) {
    // Never follow a link that points to another host with the token attached.
    if (new URL(url).origin !== new URL(this.apiUrl()).origin) {
      throw new ExternalApiError('invalid', null, 0, 'Unexpected host in pagination link');
    }
    return externalRequest<T>(this.logger, {
      method,
      url,
      body,
      headers: {
        Authorization: `Bearer ${secret}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
        'User-Agent': 'quality-intelligence',
      },
    });
  }
}
