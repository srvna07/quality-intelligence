import { z } from 'zod';
import {
  AI_OUTPUT_SCHEMA_NAMES,
  SKILL_CHANGE_NOTE_MAX_LENGTH,
  SKILL_CONTENT_MAX_LENGTH,
  SKILL_KINDS,
  SKILL_MESSAGES,
} from '../tokens/skills';

export const skillKindSchema = z.enum(SKILL_KINDS);

export const skillFrontmatterSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().min(1),
  outputSchema: z.enum(AI_OUTPUT_SCHEMA_NAMES).optional(),
});
export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;

export const skillVersionSchema = z.object({
  id: z.string().uuid(),
  skillId: z.string().uuid(),
  version: z.number().int().positive(),
  content: z.string(),
  outputSchema: z.enum(AI_OUTPUT_SCHEMA_NAMES).nullable(),
  changeNote: z.string().nullable(),
  createdAt: z.coerce.date(),
});
export type SkillVersion = z.infer<typeof skillVersionSchema>;

export const skillSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  kind: skillKindSchema,
  name: z.string(),
  description: z.string(),
  isActive: z.boolean(),
  activeVersion: z.number().int().positive().nullable(),
  latestVersion: z.number().int().positive(),
  updatedAt: z.coerce.date(),
});
export type SkillSummary = z.infer<typeof skillSummarySchema>;

export const skillListSchema = z.array(skillSummarySchema);

export const skillDetailSchema = skillSummarySchema.extend({
  activeVersionId: z.string().uuid().nullable(),
  content: z.string(),
});
export type SkillDetail = z.infer<typeof skillDetailSchema>;

export const skillVersionListSchema = z.array(skillVersionSchema);

export const skillVersionInputSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, SKILL_MESSAGES.contentRequired)
    .max(SKILL_CONTENT_MAX_LENGTH, SKILL_MESSAGES.contentTooLong),
  changeNote: z
    .string()
    .trim()
    .max(SKILL_CHANGE_NOTE_MAX_LENGTH, SKILL_MESSAGES.changeNoteTooLong)
    .transform((value) => value || null)
    .nullable()
    .optional(),
});
export type SkillVersionInput = z.input<typeof skillVersionInputSchema>;
export type SkillVersionData = z.output<typeof skillVersionInputSchema>;

export const skillRollbackSchema = z.object({
  versionId: z.string().uuid(),
});
export type SkillRollbackInput = z.infer<typeof skillRollbackSchema>;
