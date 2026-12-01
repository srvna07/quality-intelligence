import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  requirementAnalysisOutputSchema,
  testDataItemSchema,
  testStepSchema,
  type RequirementAnalysis,
  type TestCase,
  type TestScenario,
} from '@quality-intelligence/shared/types';

const stepsSchema = z.array(testStepSchema);
const testDataSchema = z.array(testDataItemSchema);

export const scenarioInclude = {
  _count: { select: { testCases: true } },
} satisfies Prisma.TestScenarioInclude;

export const testCaseInclude = {
  scenario: { select: { requirementId: true } },
} satisfies Prisma.TestCaseInclude;

type ScenarioRow = Prisma.TestScenarioGetPayload<{ include: typeof scenarioInclude }>;
type TestCaseRow = Prisma.TestCaseGetPayload<{ include: typeof testCaseInclude }>;
type AnalysisRow = Prisma.RequirementAnalysisGetPayload<object>;

export const toScenario = (row: ScenarioRow): TestScenario => ({
  id: row.id,
  projectId: row.projectId,
  requirementId: row.requirementId,
  title: row.title,
  description: row.description,
  type: row.type,
  priority: row.priority,
  preconditions: row.preconditions,
  coveredCriteria: row.coveredCriteria,
  status: row.status,
  origin: row.origin,
  testCaseCount: row._count.testCases,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const toTestCase = (row: TestCaseRow): TestCase => ({
  id: row.id,
  projectId: row.projectId,
  scenarioId: row.scenarioId,
  requirementId: row.scenario.requirementId,
  title: row.title,
  objective: row.objective,
  preconditions: row.preconditions,
  steps: stepsSchema.parse(row.steps),
  testData: testDataSchema.parse(row.testData),
  priority: row.priority,
  tags: row.tags,
  status: row.status,
  origin: row.origin,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const toAnalysis = (row: AnalysisRow): RequirementAnalysis => ({
  id: row.id,
  requirementId: row.requirementId,
  content: requirementAnalysisOutputSchema.parse(row.content),
  createdAt: row.createdAt,
});
