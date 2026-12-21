import { Injectable } from '@nestjs/common';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { ProjectAccessService } from '../projects/project-access.service';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  BRAND_NAME,
  DEFECT_STATUSES,
  REQUIREMENT_SOURCES,
  RUN_STATUSES,
  SKILL_DOMAINS,
  SKILL_ROUTING,
  SKILL_STAGES,
  type PermissionKey,
} from '@quality-intelligence/shared/tokens';
import { runListQuerySchema } from '@quality-intelligence/shared/types';
import { DefectsService } from '../defects/defects.service';
import { InvestigationService } from '../investigation/investigation.service';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { InsightsService } from '../quality/insights.service';
import { ReleaseReadinessService } from '../quality/release-readiness.service';
import { TraceabilityService } from '../quality/traceability.service';
import { RequirementsService } from '../requirements/requirements.service';
import { RunsService } from '../runs/runs.service';
import { SkillsService } from '../skills/skills.service';

const SERVER_VERSION = '1.0.0';
const MAX_LIST = 100;

const json = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
});

const projectId = z.string().uuid().describe('Project id from list_projects');

/**
 * The Quality Intelligence MCP server: read-only tools that let external agents (Claude
 * Desktop, IDE assistants, CI bots) ask about requirements, coverage, runs and defects.
 * Nothing here changes data or calls an LLM, so an agent cannot spend tokens or alter work.
 */
@Injectable()
export class McpServerFactory {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requirements: RequirementsService,
    private readonly traceability: TraceabilityService,
    private readonly insights: InsightsService,
    private readonly defects: DefectsService,
    private readonly runs: RunsService,
    private readonly investigations: InvestigationService,
    private readonly access: ProjectAccessService,
    private readonly rbac: RbacService,
    private readonly readiness: ReleaseReadinessService,
    private readonly skills: SkillsService,
  ) {}

  /** Builds a server for one token holder; every tool only sees that user's projects. */
  create(user: UserProfile): McpServer {
    // Every tool checks the same project permission the matching API route requires.
    const guard = (id: string, permission: PermissionKey) => this.rbac.assert(user, permission, id);
    const server = new McpServer(
      { name: 'quality-intelligence', version: SERVER_VERSION },
      {
        instructions: `${BRAND_NAME} exposes software quality data: requirements and work items synced from GitHub and Azure DevOps, requirement-to-test traceability, quality insights, test runs with AI failure investigations, defects, and the testing skills library with skill recommendations. All tools are read-only. Start with list_projects.`,
      },
    );

    server.registerTool(
      'list_projects',
      { description: 'List projects with their environments.', inputSchema: {} },
      async () => {
        const ids = await this.access.accessibleProjectIds(user);
        return json(
          await this.prisma.project.findMany({
            where: { id: { in: ids } },
            select: {
              id: true,
              name: true,
              description: true,
              environments: { select: { id: true, name: true, baseUrl: true } },
            },
            orderBy: { name: 'asc' },
          }),
        );
      },
    );

    server.registerTool(
      'list_requirements',
      {
        description:
          'List requirements and work items (user stories, issues, bugs) in a project, newest first.',
        inputSchema: {
          projectId,
          search: z
            .string()
            .max(200)
            .optional()
            .describe('Text to search in title and description'),
          source: z.enum(REQUIREMENT_SOURCES).optional(),
        },
      },
      async (args) => {
        await guard(args.projectId, 'requirements:view');
        const items = await this.requirements.list(args.projectId, {
          search: args.search,
          source: args.source,
        });
        return json(
          items.slice(0, MAX_LIST).map((item) => ({
            id: item.id,
            title: item.title,
            type: item.workItemType ?? 'Requirement',
            source: item.source,
            externalId: item.externalId,
            externalUrl: item.externalUrl,
            state: item.externalState ?? null,
            priority: item.priority,
            acceptanceCriteria: item.acceptanceCriteria,
          })),
        );
      },
    );

    server.registerTool(
      'get_traceability',
      {
        description:
          'Requirement-to-test traceability: scenarios, test cases, scripts, last run status, open defects and coverage score per requirement.',
        inputSchema: { projectId },
      },
      async (args) => {
        await guard(args.projectId, 'traceability:view');
        return json(await this.traceability.matrix(args.projectId));
      },
    );

    server.registerTool(
      'get_quality_insights',
      {
        description:
          'Quality score with its parts, untested requirements, flaky, failing and stale scripts, review backlog and the latest AI briefing.',
        inputSchema: { projectId },
      },
      async (args) => {
        await guard(args.projectId, 'quality-insights:view');
        return json(await this.insights.get(args.projectId));
      },
    );

    server.registerTool(
      'get_release_readiness',
      {
        description:
          'Release readiness verdict (ready, at_risk, blocked) with each quality gate and a risk-ranked regression list. Useful as a CI or release gate.',
        inputSchema: { projectId },
      },
      async (args) => {
        await guard(args.projectId, 'reports:view');
        return json(await this.readiness.assess(args.projectId));
      },
    );

    server.registerTool(
      'list_skills',
      {
        description:
          'Testing skills in the library (shared, plus the project’s own), with domain, the workflow steps that use them, tools and quality score.',
        inputSchema: { projectId, domain: z.enum(SKILL_DOMAINS).optional() },
      },
      async (args) => {
        await guard(args.projectId, 'skills:view');
        const skills = await this.skills.list({ user, projectId: args.projectId });
        return json(
          skills
            .filter((skill) => skill.isActive && (!args.domain || skill.domain === args.domain))
            .map(({ slug, name, kind, domain, description, stages, tools, qualityScore }) => ({
              slug,
              name,
              kind,
              domain,
              description,
              stages,
              tools,
              qualityScore,
            })),
        );
      },
    );

    server.registerTool(
      'recommend_skills',
      {
        description:
          'Which testing skills Quality Intelligence would apply to a requirement or other input at a given workflow step, with the reasons and tool availability.',
        inputSchema: {
          projectId,
          stage: z.enum(SKILL_STAGES),
          text: z.string().trim().min(1).max(SKILL_ROUTING.previewTextMaxLength),
        },
      },
      async (args) => {
        await guard(args.projectId, 'skills:view');
        return json(
          await this.skills.route(
            { user, projectId: args.projectId },
            { stage: args.stage, text: args.text },
          ),
        );
      },
    );

    server.registerTool(
      'list_test_runs',
      {
        description: 'Recent automated test runs, newest first.',
        inputSchema: {
          projectId,
          status: z.enum(RUN_STATUSES).optional(),
          limit: z.number().int().positive().max(MAX_LIST).default(20),
        },
      },
      async (args) => {
        await guard(args.projectId, 'test-runs:view');
        return json(
          await this.runs.list(
            args.projectId,
            runListQuerySchema.parse({ status: args.status, pageSize: args.limit }),
          ),
        );
      },
    );

    server.registerTool(
      'get_test_run',
      {
        description: 'One test run with its steps, failure and latest AI failure investigation.',
        inputSchema: { projectId, runId: z.string().uuid() },
      },
      async (args) => {
        await guard(args.projectId, 'test-results:view');
        const run = await this.runs.get(args.projectId, args.runId);
        const investigation = await this.investigations.latest(args.projectId, args.runId);
        return json({ ...run, logs: run.logs.slice(-4000), investigation });
      },
    );

    server.registerTool(
      'list_defects',
      {
        description:
          'Defects in a project with their tracker links (GitHub issue or Azure DevOps bug).',
        inputSchema: { projectId, status: z.enum(DEFECT_STATUSES).optional() },
      },
      async (args) => {
        await guard(args.projectId, 'defects:view');
        return json(await this.defects.list(args.projectId, { status: args.status }));
      },
    );

    return server;
  }
}
