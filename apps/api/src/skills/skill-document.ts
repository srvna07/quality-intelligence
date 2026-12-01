import { parse } from 'yaml';
import { AI_OUTPUT_SCHEMA_NAMES, SKILL_MESSAGES } from '@quality-intelligence/shared/tokens';
import { skillFrontmatterSchema, type SkillFrontmatter } from '@quality-intelligence/shared/types';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export class SkillDocumentError extends Error {}

export interface SkillDocument {
  frontmatter: SkillFrontmatter;
  body: string;
}

export function parseSkillDocument(content: string): SkillDocument {
  const match = FRONTMATTER_PATTERN.exec(content.trim());
  if (!match) throw new SkillDocumentError(SKILL_MESSAGES.frontmatterMissing);

  let raw: unknown;
  try {
    raw = parse(match[1]);
  } catch {
    throw new SkillDocumentError(SKILL_MESSAGES.frontmatterMissing);
  }

  const frontmatter = skillFrontmatterSchema.safeParse(raw);
  if (!frontmatter.success) {
    throw new SkillDocumentError(
      `${SKILL_MESSAGES.frontmatterInvalid}${AI_OUTPUT_SCHEMA_NAMES.join(', ')}`,
    );
  }
  return { frontmatter: frontmatter.data, body: match[2].trim() };
}
