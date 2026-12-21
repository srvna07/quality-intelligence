import type {
  ConnectionTestResult,
  RemoteContainer,
  WorkItemComment,
  WorkItemRelation,
} from '@quality-intelligence/shared/types';
import type { IntegrationProvider, RequirementPriority } from '@quality-intelligence/shared/tokens';

/** A work item from any tracker, already mapped to the platform's requirement fields. */
export interface ExternalWorkItem {
  /** Issue number or work item id, as a string. */
  externalId: string;
  externalUrl: string;
  workItemType: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  priority: RequirementPriority;
  tags: string[];
  state: string;
  updatedAt: Date | null;
  comments: WorkItemComment[];
  relations: WorkItemRelation[];
}

export interface WorkItemQuery {
  state: 'open' | 'closed' | 'all';
  since?: Date;
  workItemTypes?: string[];
  ids?: number[];
  includeComments: boolean;
  maxItems: number;
}

export interface WorkItemPage {
  items: ExternalWorkItem[];
  /** Ids that were requested but are of a type this sync does not take. */
  skipped: number;
  /** More items matched than maxItems allowed. */
  truncated: boolean;
}

/** An existing bug in the tracker, used to look for duplicates. */
export interface ExternalBug {
  number: number;
  title: string;
  body: string;
  state: string;
  url: string;
}

/** A bug to create in the tracker. Text is plain; connectors format it for their platform. */
export interface BugReport {
  title: string;
  summary: string;
  stepsToReproduce: string[];
  expectedResult: string;
  actualResult: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  priority: RequirementPriority;
  /** The source work item's id in the same tracker, to link the bug to it. */
  sourceExternalId: string | null;
  sourceTitle: string | null;
  /** Context lines added to the description, e.g. the test case and run. */
  context: string[];
  /** Platform reference so the bug can be traced back. */
  reference: string;
}

export interface CreatedBug {
  externalId: string;
  url: string;
}

/**
 * One tracker. Config is already validated for the provider; secret is the decrypted token.
 * Connectors only speak HTTP to their platform; storage, permissions and AI live elsewhere.
 */
export interface TrackerConnector<Config> {
  readonly provider: IntegrationProvider;
  externalKey(config: Config): string;
  webUrl(config: Config): string;
  defaultName(config: Config): string;
  testConnection(config: Config, secret: string): Promise<ConnectionTestResult>;
  listContainers(secret: string, scope: Record<string, string>): Promise<RemoteContainer[]>;
  fetchWorkItems(config: Config, secret: string, query: WorkItemQuery): Promise<WorkItemPage>;
  searchBugs(config: Config, secret: string, text: string, limit: number): Promise<ExternalBug[]>;
  getBug(config: Config, secret: string, number: number): Promise<ExternalBug>;
  createBug(config: Config, secret: string, bug: BugReport): Promise<CreatedBug>;
}
