import { z } from 'zod';
import {
  PROPOSAL_STATUSES,
  SCRIPT_CHANGE_NOTE_MAX_LENGTH,
  SCRIPT_CODE_MAX_LENGTH,
  SCRIPT_MESSAGES,
  SCRIPT_SOURCES,
} from '../tokens/scripts';
import { HEALING_CONFIDENCE } from '../tokens/test-design';

export const scriptSourceSchema = z.enum(SCRIPT_SOURCES);
export const proposalStatusSchema = z.enum(PROPOSAL_STATUSES);

export const explorationStepSchema = z.object({
  tool: z.string(),
  args: z.record(z.string(), z.unknown()),
  ok: z.boolean(),
  summary: z.string(),
});
export type ExplorationStep = z.infer<typeof explorationStepSchema>;

export const testScriptVersionSchema = z.object({
  id: z.string().uuid(),
  scriptId: z.string().uuid(),
  version: z.number().int().positive(),
  code: z.string(),
  source: scriptSourceSchema,
  changeNote: z.string().nullable(),
  exploration: z.array(explorationStepSchema),
  createdAt: z.coerce.date(),
});
export type TestScriptVersion = z.infer<typeof testScriptVersionSchema>;
export const testScriptVersionListSchema = z.array(testScriptVersionSchema);

export const testScriptSummarySchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  testCaseId: z.string().uuid(),
  testCaseTitle: z.string(),
  fileName: z.string(),
  currentVersion: z.number().int().positive(),
  currentSource: scriptSourceSchema,
  pendingProposals: z.number().int().nonnegative(),
  updatedAt: z.coerce.date(),
});
export type TestScriptSummary = z.infer<typeof testScriptSummarySchema>;
export const testScriptListSchema = z.array(testScriptSummarySchema);

export const testScriptDetailSchema = testScriptSummarySchema.extend({
  currentVersionId: z.string().uuid(),
  code: z.string(),
  notes: z.array(z.string()),
});
export type TestScriptDetail = z.infer<typeof testScriptDetailSchema>;

export const generateScriptInputSchema = z.object({
  testCaseId: z.string().uuid(),
});
export type GenerateScriptInput = z.infer<typeof generateScriptInputSchema>;

export const scriptVersionInputSchema = z.object({
  code: z
    .string()
    .min(1, SCRIPT_MESSAGES.codeRequired)
    .max(SCRIPT_CODE_MAX_LENGTH, SCRIPT_MESSAGES.codeTooLong),
  changeNote: z
    .string()
    .trim()
    .max(SCRIPT_CHANGE_NOTE_MAX_LENGTH, SCRIPT_MESSAGES.changeNoteTooLong)
    .transform((value) => value || null)
    .nullable()
    .optional(),
});
export type ScriptVersionInput = z.input<typeof scriptVersionInputSchema>;
export type ScriptVersionData = z.output<typeof scriptVersionInputSchema>;

export const healScriptInputSchema = z.object({
  runId: z.string().uuid(),
});
export type HealScriptInput = z.infer<typeof healScriptInputSchema>;

export const healingProposalSchema = z.object({
  id: z.string().uuid(),
  scriptId: z.string().uuid(),
  runId: z.string().uuid().nullable(),
  baseVersion: z.number().int().positive(),
  proposedCode: z.string(),
  baseCode: z.string(),
  rootCause: z.string(),
  fixSummary: z.string(),
  confidence: z.enum(HEALING_CONFIDENCE),
  status: proposalStatusSchema,
  createdAt: z.coerce.date(),
});
export type HealingProposal = z.infer<typeof healingProposalSchema>;
export const healingProposalListSchema = z.array(healingProposalSchema);
