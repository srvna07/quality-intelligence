import { KNOWLEDGE_SKILL_SECTIONS } from '@quality-intelligence/shared/tokens';
import { loadLibrary } from './skill-library.fixture';
import { assessSkillQuality } from './skill-quality';
import { routeSkills } from './skill-router';
import { scanSkillContent } from './skill-security';

const library = loadLibrary();
const knowledge = library.filter((entry) => entry.kind === 'knowledge');

describe('shipped skills library', () => {
  it('has a broad knowledge library across every testing domain', () => {
    expect(knowledge.length).toBeGreaterThanOrEqual(60);
    const domains = new Set(knowledge.map((entry) => entry.meta.domain));
    for (const domain of [
      'requirements',
      'test-design',
      'functional',
      'api',
      'ui-automation',
      'performance',
      'security',
      'accessibility',
      'mobile',
      'data',
      'ai-testing',
      'defect-release',
    ]) {
      expect(domains).toContain(domain);
    }
  });

  it.each(knowledge.map((entry) => [entry.slug, entry] as const))(
    '%s has every section, stages, keywords and an evaluation sample',
    (_slug, entry) => {
      for (const section of KNOWLEDGE_SKILL_SECTIONS) {
        expect(entry.sections.get(section), `${entry.slug}: ${section}`).toBeTruthy();
      }
      expect(entry.meta.stages?.length).toBeGreaterThan(0);
      expect(entry.meta.keywords?.length).toBeGreaterThanOrEqual(6);
      expect(entry.meta.evaluation?.length).toBeGreaterThan(0);
    },
  );

  it.each(library.map((entry) => [entry.slug, entry] as const))(
    '%s has no content the security scan flags',
    (_slug, entry) => {
      expect(scanSkillContent(entry.body)).toEqual([]);
    },
  );

  it.each(knowledge.map((entry) => [entry.slug, entry] as const))(
    '%s depends only on skills that exist and share a stage with it',
    (_slug, entry) => {
      for (const dependency of entry.meta.dependsOn ?? []) {
        const target = library.find((candidate) => candidate.slug === dependency);
        expect(target, `${entry.slug} depends on ${dependency}`).toBeDefined();
        const shared = (entry.meta.stages ?? []).filter((stage) =>
          (target?.meta.stages ?? []).includes(stage),
        );
        expect(shared.length, `${entry.slug} and ${dependency} share no stage`).toBeGreaterThan(0);
      }
    },
  );

  it.each(knowledge.map((entry) => [entry.slug, entry] as const))(
    '%s is selected by the router for its own evaluation samples',
    (_slug, entry) => {
      for (const sample of entry.meta.evaluation ?? []) {
        const outcome = routeSkills(library, { stage: sample.stage, text: sample.input });
        const slugs = outcome.selected.map((item) => item.entry.slug);
        expect(slugs, `${sample.stage}: ${sample.input}`).toContain(entry.slug);
      }
    },
  );

  it.each(library.map((entry) => [entry.slug, entry] as const))(
    '%s scores as ready on the quality model',
    (_slug, entry) => {
      const quality = assessSkillQuality(entry, scanSkillContent(entry.body), []);
      expect(quality.issues).toEqual([]);
      expect(quality.score).toBeGreaterThanOrEqual(80);
    },
  );
});
