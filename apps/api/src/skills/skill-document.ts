import { parse } from 'yaml';
import { AI_OUTPUT_SCHEMA_NAMES, SKILL_MESSAGES } from '@quality-intelligence/shared/tokens';
import { skillFrontmatterSchema, type SkillFrontmatter } from '@quality-intelligence/shared/types';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const SECTION_HEADING = /^##\s+(.+?)\s*$/;
const SLUG_MAX_LENGTH = 60;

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
    const fields = [...new Set(frontmatter.error.issues.map((issue) => issue.path.join('.')))];
    throw new SkillDocumentError(
      `${SKILL_MESSAGES.frontmatterInvalid}${AI_OUTPUT_SCHEMA_NAMES.join(', ')}. Check: ${fields.join(', ')}`,
    );
  }
  return { frontmatter: frontmatter.data, body: match[2].trim() };
}

/** Splits a skill body into its "## Heading" sections, keyed by heading text. */
export function extractSections(body: string): Map<string, string> {
  const sections = new Map<string, string>();
  let heading: string | null = null;
  let lines: string[] = [];
  const flush = () => {
    if (heading) sections.set(heading, lines.join('\n').trim());
  };
  for (const line of body.split(/\r?\n/)) {
    const match = SECTION_HEADING.exec(line);
    if (match) {
      flush();
      heading = match[1];
      lines = [];
    } else if (heading) {
      lines.push(line);
    }
  }
  flush();
  return sections;
}

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH);
