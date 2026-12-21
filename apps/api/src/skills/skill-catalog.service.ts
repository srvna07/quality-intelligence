import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { extractSections, parseSkillDocument, SkillDocumentError } from './skill-document';
import type { CatalogEntry } from './skill-router';

const CACHE_TTL_MS = 30000;

/**
 * Every skill with its active, approved version parsed once and cached. The router and the
 * Skills API read from here, so no request re-parses the whole library. Writes invalidate it.
 */
@Injectable()
export class SkillCatalogService {
  private readonly logger = new Logger(SkillCatalogService.name);
  private cache: { at: number; entries: CatalogEntry[] } | null = null;
  private readonly parsed = new Map<string, CatalogEntry>();

  constructor(private readonly prisma: PrismaService) {}

  invalidate(): void {
    this.cache = null;
  }

  async entries(): Promise<CatalogEntry[]> {
    if (this.cache && Date.now() - this.cache.at < CACHE_TTL_MS) return this.cache.entries;
    const rows = await this.prisma.skill.findMany({
      where: { activeVersion: { status: 'approved' } },
      select: {
        id: true,
        slug: true,
        kind: true,
        name: true,
        description: true,
        isActive: true,
        isProtected: true,
        scope: true,
        organizationId: true,
        projectId: true,
        updatedAt: true,
        activeVersion: { select: { id: true, version: true, content: true } },
      },
    });
    const entries: CatalogEntry[] = [];
    const used = new Set<string>();
    for (const row of rows) {
      const version = row.activeVersion;
      if (!version) continue;
      const key = `${version.id}:${row.isActive}:${row.updatedAt.getTime()}`;
      used.add(key);
      let entry = this.parsed.get(key);
      if (!entry) {
        try {
          const { frontmatter, body } = parseSkillDocument(version.content);
          entry = {
            id: row.id,
            slug: row.slug,
            kind: row.kind,
            name: row.name,
            description: row.description,
            isActive: row.isActive,
            isProtected: row.isProtected,
            scope: row.scope,
            organizationId: row.organizationId,
            projectId: row.projectId,
            versionId: version.id,
            version: version.version,
            updatedAt: row.updatedAt,
            meta: frontmatter,
            body,
            sections: extractSections(body),
          };
          this.parsed.set(key, entry);
        } catch (error) {
          if (!(error instanceof SkillDocumentError)) throw error;
          this.logger.warn(`Skill ${row.slug} has an unreadable active version; it is skipped`);
          continue;
        }
      }
      entries.push(entry);
    }
    for (const key of this.parsed.keys()) if (!used.has(key)) this.parsed.delete(key);
    this.cache = { at: Date.now(), entries };
    return entries;
  }
}
