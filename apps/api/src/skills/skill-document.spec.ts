import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import {
  QA_STANDARDS_FILE_NAME,
  SHARED_SKILLS_FOLDER,
  SKILL_FILE_NAME,
} from '@quality-intelligence/shared/tokens';
import { AI_OUTPUT_SCHEMAS } from '@quality-intelligence/shared/types';
import { extractSections, parseSkillDocument, slugify, SkillDocumentError } from './skill-document';

const SKILLS_DIR = resolve(process.env.SKILLS_DIR ?? '');
const EXAMPLE_PATTERN = /```json\n([\s\S]*?)\n```/;

/** Workflow skills are the folders whose frontmatter names an output schema. */
const skillFolders = readdirSync(SKILLS_DIR)
  .filter((folder) => folder !== SHARED_SKILLS_FOLDER)
  .filter((folder) =>
    /\noutputSchema:/.test(readFileSync(join(SKILLS_DIR, folder, SKILL_FILE_NAME), 'utf8')),
  );

describe('parseSkillDocument', () => {
  it('reads frontmatter and body', () => {
    const document = parseSkillDocument(
      '---\nname: A\ndescription: B\noutputSchema: testCases\n---\n# Body',
    );
    expect(document).toEqual({
      frontmatter: { name: 'A', description: 'B', outputSchema: 'testCases' },
      body: '# Body',
    });
  });

  it('rejects missing or invalid frontmatter', () => {
    expect(() => parseSkillDocument('# No frontmatter')).toThrow(SkillDocumentError);
    expect(() => parseSkillDocument('---\nname: A\n---\nbody')).toThrow(SkillDocumentError);
    expect(() =>
      parseSkillDocument('---\nname: A\ndescription: B\noutputSchema: nope\n---\n'),
    ).toThrow(SkillDocumentError);
  });

  it('splits a body into its sections', () => {
    const sections = extractSections('# Title\n\n## Method\n1. One\n\n## Output\nJSON');
    expect([...sections.keys()]).toEqual(['Method', 'Output']);
    expect(sections.get('Method')).toBe('1. One');
  });

  it('turns names into slugs', () => {
    expect(slugify('Checkout & Payment Rules!')).toBe('checkout-payment-rules');
  });

  it('accepts the shared QA standards without an output schema', () => {
    const content = readFileSync(
      join(SKILLS_DIR, SHARED_SKILLS_FOLDER, QA_STANDARDS_FILE_NAME),
      'utf8',
    );
    expect(parseSkillDocument(content).frontmatter.outputSchema).toBeUndefined();
  });

  it.each(skillFolders)(
    '%s has valid frontmatter and an example that matches its schema',
    (folder) => {
      const content = readFileSync(join(SKILLS_DIR, folder, SKILL_FILE_NAME), 'utf8');
      const { frontmatter, body } = parseSkillDocument(content);
      expect(frontmatter.outputSchema).toBeDefined();
      expect(body).toContain('## Rules');
      expect(body).toContain('## Example');
      const example = JSON.parse(EXAMPLE_PATTERN.exec(body)?.[1] ?? 'null');
      const schema = AI_OUTPUT_SCHEMAS[frontmatter.outputSchema!];
      expect(schema.safeParse(example).success).toBe(true);
    },
  );
});
