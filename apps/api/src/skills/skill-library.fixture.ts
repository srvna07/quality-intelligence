import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { SHARED_SKILLS_FOLDER, SKILL_FILE_NAME } from '@quality-intelligence/shared/tokens';
import { extractSections, parseSkillDocument } from './skill-document';
import type { CatalogEntry } from './skill-router';

const SKILLS_DIR = resolve(process.env.SKILLS_DIR ?? '');

/** The shipped library, loaded the way the catalog loads approved versions. */
export function loadLibrary(): CatalogEntry[] {
  return readdirSync(SKILLS_DIR)
    .filter((folder) => folder !== SHARED_SKILLS_FOLDER)
    .filter((folder) => existsSync(join(SKILLS_DIR, folder, SKILL_FILE_NAME)))
    .map((slug, index) => {
      const content = readFileSync(join(SKILLS_DIR, slug, SKILL_FILE_NAME), 'utf8');
      const { frontmatter, body } = parseSkillDocument(content);
      return {
        id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
        slug,
        kind: frontmatter.outputSchema ? 'skill' : 'knowledge',
        name: frontmatter.name,
        description: frontmatter.description,
        isActive: true,
        isProtected: true,
        scope: 'shared',
        organizationId: null,
        projectId: null,
        versionId: `version-${slug}`,
        version: 1,
        updatedAt: new Date(0),
        meta: frontmatter,
        body,
        sections: extractSections(body),
      } satisfies CatalogEntry;
    });
}
