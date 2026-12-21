import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  AI_MESSAGES,
  DUPLICATE_CANDIDATES_MAX,
  INTEGRATION_MESSAGES,
  SKILL_SLUGS,
} from '@quality-intelligence/shared/tokens';
import {
  workItemAssessmentOutputSchema,
  type Defect,
  type DuplicateCandidate,
  type DuplicateReport,
  type WorkItemAssessment,
} from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { DefectsService } from '../defects/defects.service';
import { PrismaService } from '../prisma/prisma.service';
import { splitCriteria } from '../quality/quality.util';
import { RequirementsService } from '../requirements/requirements.service';
import type { BugReport, ExternalBug } from './connectors/connector.types';
import { searchTerms } from './connectors/github.connector';
import { IntegrationsService, type ResolvedIntegration } from './integrations.service';

/** Resource-level check run once the target tracker is known (GitHub or Azure DevOps). */
export type TrackerAuthorizer = (provider: 'github' | 'azure_devops') => Promise<void>;

type AssessmentRow = Prisma.WorkItemAssessmentGetPayload<object>;

const toAssessment = (row: AssessmentRow): WorkItemAssessment => {
  const content = workItemAssessmentOutputSchema.parse(row.content);
  return {
    id: row.id,
    requirementId: row.requirementId,
    riskLevel: content.riskLevel,
    content,
    createdAt: row.createdAt,
  };
};

const REMOTE_PREFIX = 'remote:';
const LOCAL_PREFIX = 'local:';

/** Shares of title words in common, as a cheap first filter for local duplicates. */
const overlap = (a: string, b: string) => {
  const left = new Set(searchTerms(a, 20));
  const right = searchTerms(b, 20);
  if (left.size === 0 || right.length === 0) return 0;
  return right.filter((word) => left.has(word)).length / Math.max(left.size, right.length);
};

/**
 * The quality engine applied to tracker work items, whatever their source: risk and
 * acceptance-criteria assessment, duplicate-bug detection and raising approved defects
 * back in the tracker they came from, with links both ways.
 */
@Injectable()
export class WorkItemIntelligenceService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly requirements: RequirementsService,
    private readonly defects: DefectsService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
  ) {}

  async latestAssessment(
    projectId: string,
    requirementId: string,
  ): Promise<WorkItemAssessment | null> {
    await this.requirements.get(projectId, requirementId);
    const row = await this.prisma.workItemAssessment.findFirst({
      where: { projectId, requirementId },
      orderBy: { createdAt: 'desc' },
    });
    return row ? toAssessment(row) : null;
  }

  assess(projectId: string, requirementId: string): Promise<WorkItemAssessment> {
    return this.lock.run(`assess:${requirementId}`, async () => {
      const requirement = await this.requirements.get(projectId, requirementId);
      const stepInput = {
        workItem: {
          source: requirement.source,
          type: requirement.workItemType ?? 'Requirement',
          title: requirement.title,
          description: requirement.description,
          acceptanceCriteria: splitCriteria(requirement.acceptanceCriteria),
          state: requirement.externalState ?? null,
          priority: requirement.priority,
          labels: requirement.tags,
          comments: requirement.comments ?? [],
          relations: requirement.relations ?? [],
        },
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.workItemAssessment, 'workItemAssessment', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'work item assessment',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });
      const row = await this.prisma.workItemAssessment.create({
        data: {
          projectId,
          requirementId,
          riskLevel: output.riskLevel,
          content: output as unknown as Prisma.InputJsonValue,
          skillVersionId: prompt.skillVersionId,
        },
      });
      return toAssessment(row);
    });
  }

  async findDuplicates(
    projectId: string,
    defectId: string,
    integrationId?: string,
  ): Promise<DuplicateReport> {
    const defect = await this.defects.get(projectId, defectId);
    const resolved = await this.targetIntegration(projectId, defect, integrationId, false);

    const remote: ExternalBug[] = resolved
      ? await this.integrations.check(resolved.row.provider, () =>
          resolved.connector.searchBugs(
            resolved.config,
            resolved.secret,
            defect.title,
            DUPLICATE_CANDIDATES_MAX,
          ),
        )
      : [];
    const localRows = await this.prisma.defect.findMany({
      where: { projectId, id: { not: defectId }, status: { not: 'dismissed' } },
      select: { id: true, title: true, summary: true, status: true, externalUrl: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const local = localRows
      .map((row) => ({ row, score: overlap(defect.title, row.title) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, DUPLICATE_CANDIDATES_MAX);

    const searched = remote.length + local.length;
    if (searched === 0) {
      return {
        integrationId: resolved?.row.id ?? null,
        isLikelyDuplicate: false,
        summary: 'No similar bugs were found.',
        candidates: [],
        searched: 0,
      };
    }

    const known = new Map<
      string,
      Omit<DuplicateCandidate, 'similarity' | 'confidence' | 'reason'>
    >();
    for (const bug of remote) {
      known.set(`${REMOTE_PREFIX}${bug.number}`, {
        key: `${REMOTE_PREFIX}${bug.number}`,
        source: 'remote',
        title: bug.title,
        url: bug.url,
        state: bug.state,
      });
    }
    for (const { row } of local) {
      known.set(`${LOCAL_PREFIX}${row.id}`, {
        key: `${LOCAL_PREFIX}${row.id}`,
        source: 'local',
        title: row.title,
        url: row.externalUrl,
        state: row.status,
      });
    }

    const stepInput = {
      defect: {
        title: defect.title,
        summary: defect.summary,
        stepsToReproduce: defect.stepsToReproduce,
        expectedResult: defect.expectedResult,
        actualResult: defect.actualResult,
      },
      candidates: [
        ...remote.map((bug) => ({
          key: `${REMOTE_PREFIX}${bug.number}`,
          title: bug.title,
          state: bug.state,
          excerpt: bug.body,
        })),
        ...local.map(({ row }) => ({
          key: `${LOCAL_PREFIX}${row.id}`,
          title: row.title,
          state: row.status,
          excerpt: row.summary.slice(0, 1500),
        })),
      ],
    };
    const prompt = await this.prompts.load(SKILL_SLUGS.duplicateDetection, 'duplicateDetection', {
      projectId,
      input: stepInput,
    });
    const output = await this.llm.generateJson({
      label: 'duplicate detection',
      system: prompt.system,
      prompt: buildInputPrompt(stepInput),
      schema: prompt.schema,
    });

    // Keep only keys that were really offered; the model cannot add candidates.
    const candidates = output.candidates
      .flatMap((candidate) => {
        const base = known.get(candidate.key);
        return base
          ? [
              {
                ...base,
                similarity: candidate.similarity,
                confidence: candidate.confidence,
                reason: candidate.reason,
              },
            ]
          : [];
      })
      .sort((a, b) => b.similarity - a.similarity);

    return {
      integrationId: resolved?.row.id ?? null,
      isLikelyDuplicate: output.isLikelyDuplicate && candidates.length > 0,
      summary: output.summary,
      candidates,
      searched,
    };
  }

  /** Creates the bug in the tracker. Only reviewed (open) defects, and only once. */
  raise(
    projectId: string,
    defectId: string,
    integrationId?: string,
    authorize?: TrackerAuthorizer,
  ): Promise<Defect> {
    return this.lock.run(`raise:${defectId}`, async () => {
      const defect = await this.defects.get(projectId, defectId);
      if (defect.status !== 'open')
        throw new BadRequestException(INTEGRATION_MESSAGES.defectNotApproved);
      if (defect.externalId) throw new BadRequestException(INTEGRATION_MESSAGES.alreadyRaised);
      const resolved = await this.targetIntegration(projectId, defect, integrationId, true);
      if (!resolved) throw new BadRequestException(INTEGRATION_MESSAGES.noIntegrationForDefect);
      await authorize?.(resolved.row.provider);

      const report = await this.bugReport(defect, resolved);
      const created = await this.integrations.check(resolved.row.provider, () =>
        resolved.connector.createBug(resolved.config, resolved.secret, report),
      );
      return this.defects.markRaised(projectId, defectId, {
        integrationId: resolved.row.id,
        externalId: created.externalId,
        externalUrl: created.url,
      });
    });
  }

  /** Links the defect to an existing bug instead of raising a duplicate. */
  async link(
    projectId: string,
    defectId: string,
    integrationId: string,
    externalNumber: number,
    authorize?: TrackerAuthorizer,
  ): Promise<Defect> {
    const defect = await this.defects.get(projectId, defectId);
    if (defect.externalId) throw new BadRequestException(INTEGRATION_MESSAGES.alreadyRaised);
    const resolved = await this.integrations.resolve(projectId, integrationId);
    await authorize?.(resolved.row.provider);
    const bug = await this.integrations.check(resolved.row.provider, () =>
      resolved.connector.getBug(resolved.config, resolved.secret, externalNumber),
    );
    return this.defects.markRaised(projectId, defectId, {
      integrationId,
      externalId: String(bug.number),
      externalUrl: bug.url,
    });
  }

  private async targetIntegration(
    projectId: string,
    defect: Defect,
    integrationId: string | undefined,
    required: boolean,
  ): Promise<ResolvedIntegration | null> {
    if (integrationId) return this.integrations.resolve(projectId, integrationId);
    if (defect.integrationId) return this.integrations.resolve(projectId, defect.integrationId);
    if (defect.requirementId) {
      const requirement = await this.prisma.requirement.findFirst({
        where: { id: defect.requirementId, projectId },
        select: { integrationId: true },
      });
      if (requirement?.integrationId) {
        return this.integrations.resolve(projectId, requirement.integrationId);
      }
    }
    if (required) throw new BadRequestException(INTEGRATION_MESSAGES.noIntegrationForDefect);
    return null;
  }

  private async bugReport(defect: Defect, resolved: ResolvedIntegration): Promise<BugReport> {
    const requirement = defect.requirementId
      ? await this.prisma.requirement.findUnique({
          where: { id: defect.requirementId },
          select: { title: true, externalId: true, integrationId: true, externalUrl: true },
        })
      : null;
    const sameTracker = requirement?.integrationId === resolved.row.id;
    const context: string[] = [];
    if (defect.testCaseTitle) context.push(`Test case: ${defect.testCaseTitle}`);
    if (defect.runId) context.push(`Failed automated run: ${defect.runId}`);
    if (requirement && !sameTracker) {
      context.push(
        `Requirement: ${requirement.title}${requirement.externalUrl ? ` (${requirement.externalUrl})` : ''}`,
      );
    }
    return {
      title: defect.title,
      summary: defect.summary,
      stepsToReproduce: defect.stepsToReproduce,
      expectedResult: defect.expectedResult,
      actualResult: defect.actualResult,
      severity: defect.severity,
      priority: defect.priority,
      sourceExternalId: sameTracker ? (requirement?.externalId ?? null) : null,
      sourceTitle: sameTracker ? (requirement?.title ?? null) : null,
      context,
      reference: `QI-${defect.id.slice(0, 8)}`,
    };
  }
}
