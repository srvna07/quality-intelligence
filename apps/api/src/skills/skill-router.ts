import {
  SKILL_PROMPT_SECTIONS,
  SKILL_ROUTING,
  type SkillKind,
  type SkillScope,
  type SkillStage,
} from '@quality-intelligence/shared/tokens';
import type { SkillFrontmatter } from '@quality-intelligence/shared/types';

/** One skill as the router sees it: its active, approved version, already parsed. */
export interface CatalogEntry {
  id: string;
  slug: string;
  kind: SkillKind;
  name: string;
  description: string;
  isActive: boolean;
  isProtected: boolean;
  scope: SkillScope;
  /** Null for platform skills, which every organisation can use. */
  organizationId: string | null;
  projectId: string | null;
  versionId: string;
  version: number;
  updatedAt: Date;
  meta: SkillFrontmatter;
  body: string;
  sections: Map<string, string>;
}

export interface RouteContext {
  stage: SkillStage;
  text: string;
  tags?: string[];
  priority?: string | null;
  projectId?: string | null;
  organizationId?: string | null;
}

export interface RouteSelection {
  entry: CatalogEntry;
  score: number;
  reasons: string[];
  requiredBy: string | null;
  excerpt: string;
}

export interface RouteOutcome {
  considered: number;
  selected: RouteSelection[];
  promptChars: number;
}

const BM25_K1 = 1.2;
const BM25_B = 0.75;
const FIELD_WEIGHTS = { keywords: 3, name: 2, category: 1, description: 1 } as const;
const TRIGGER_BONUS = 3;
const TRIGGER_CAP = 4;
const TAG_BONUS = 3;
const PRIORITY_BONUS = 2;
const MAX_QUERY_TERMS = 3000;
const MAX_REASON_TERMS = 4;

const STOPWORDS = new Set(
  (
    'a an and are as at be been but by can could did do does for from has have how i if in into ' +
    'is it its may me might must my no not of on or our shall should so than that the their them ' +
    'then there these they this to was we were what when where which while who will with would ' +
    'you your all any each every also only other such more most some same own just very user ' +
    'users system'
  ).split(' '),
);

/** Lower-cases, drops stopwords and folds simple plural and verb endings together. */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map(stem);
}

const normalizePhrase = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

interface IndexedEntry {
  entry: CatalogEntry;
  terms: Map<string, number>;
  keywordTerms: Set<string>;
  length: number;
}

function indexEntry(entry: CatalogEntry): IndexedEntry {
  const terms = new Map<string, number>();
  const add = (text: string | undefined, weight: number) => {
    for (const term of tokenize(text ?? '')) terms.set(term, (terms.get(term) ?? 0) + weight);
  };
  const keywords = entry.meta.keywords ?? [];
  keywords.forEach((keyword) => add(keyword, FIELD_WEIGHTS.keywords));
  add(entry.name, FIELD_WEIGHTS.name);
  add(entry.meta.category, FIELD_WEIGHTS.category);
  add(entry.meta.domain, FIELD_WEIGHTS.category);
  add(entry.description, FIELD_WEIGHTS.description);
  const length = [...terms.values()].reduce((sum, value) => sum + value, 0);
  return { entry, terms, keywordTerms: new Set(keywords.flatMap(tokenize)), length };
}

/** The parts of a knowledge skill that go into a prompt: its method, techniques and checks. */
export function promptExcerpt(
  entry: CatalogEntry,
  maxChars: number = SKILL_ROUTING.excerptMaxChars,
) {
  const parts = SKILL_PROMPT_SECTIONS.flatMap((heading) => {
    const text = entry.sections.get(heading);
    return text ? [`### ${heading}\n${text}`] : [];
  });
  const text = `## ${entry.name}\n${parts.join('\n\n')}`;
  return text.length <= maxChars ? text : `${text.slice(0, maxChars).trimEnd()}\n…`;
}

const isCandidate = (entry: CatalogEntry, context: RouteContext) =>
  entry.kind === 'knowledge' &&
  entry.isActive &&
  (entry.meta.stages ?? []).includes(context.stage) &&
  (entry.organizationId === null || entry.organizationId === context.organizationId) &&
  (entry.scope === 'shared' || (!!context.projectId && entry.projectId === context.projectId));

/**
 * Picks the knowledge skills that fit one workflow step and its input. Scoring is BM25 over
 * each skill's keywords, name, category and description, plus bonuses for trigger phrases,
 * matching tags and matching priority. A skill needs a direct signal (a keyword, trigger or
 * tag) to be picked, so loose word overlap alone never adds a skill. Dependencies come first.
 */
export function routeSkills(entries: CatalogEntry[], context: RouteContext): RouteOutcome {
  const candidates = entries.filter((entry) => isCandidate(entry, context)).map(indexEntry);
  if (candidates.length === 0) return { considered: 0, selected: [], promptChars: 0 };

  const text = context.text.slice(0, SKILL_ROUTING.inputMaxChars);
  const queryTerms = [...new Set(tokenize(text))].slice(0, MAX_QUERY_TERMS);
  const phraseText = normalizePhrase(text);
  const contextTags = new Set((context.tags ?? []).map((tag) => tag.toLowerCase()));
  const averageLength =
    candidates.reduce((sum, candidate) => sum + candidate.length, 0) / candidates.length;
  const documentFrequency = new Map<string, number>();
  for (const candidate of candidates) {
    for (const term of candidate.terms.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const idf = (term: string) => {
    const frequency = documentFrequency.get(term) ?? 0;
    return Math.log(1 + (candidates.length - frequency + 0.5) / (frequency + 0.5));
  };

  const scored = candidates.map((candidate) => {
    const reasons: string[] = [];
    let score = 0;
    const keywordHits: { term: string; weight: number }[] = [];
    for (const term of queryTerms) {
      const frequency = candidate.terms.get(term);
      if (!frequency) continue;
      const weight =
        (idf(term) * frequency * (BM25_K1 + 1)) /
        (frequency + BM25_K1 * (1 - BM25_B + (BM25_B * candidate.length) / averageLength));
      score += weight;
      if (candidate.keywordTerms.has(term)) keywordHits.push({ term, weight });
    }
    if (keywordHits.length > 0) {
      const top = keywordHits.sort((a, b) => b.weight - a.weight).slice(0, MAX_REASON_TERMS);
      reasons.push(`Matches ${top.map((hit) => `"${hit.term}"`).join(', ')}`);
    }

    const triggers = (candidate.entry.meta.triggers ?? []).filter((phrase) =>
      phraseText.includes(normalizePhrase(phrase)),
    );
    if (triggers.length > 0) {
      score += TRIGGER_BONUS * Math.min(triggers.length, TRIGGER_CAP);
      reasons.push(
        `Mentions ${triggers
          .slice(0, MAX_REASON_TERMS)
          .map((t) => `"${t}"`)
          .join(', ')}`,
      );
    }

    const tags = (candidate.entry.meta.tags ?? []).filter((tag) =>
      contextTags.has(tag.toLowerCase()),
    );
    if (tags.length > 0) {
      score += TAG_BONUS * tags.length;
      reasons.push(`Tagged ${tags.map((tag) => `"${tag}"`).join(', ')}`);
    }

    const priorityMatch =
      !!context.priority &&
      (candidate.entry.meta.priorities ?? []).includes(context.priority as never);
    if (priorityMatch) {
      score += PRIORITY_BONUS;
      reasons.push(`Priority is ${context.priority}`);
    }

    const hasSignal = keywordHits.length > 0 || triggers.length > 0 || tags.length > 0;
    return { entry: candidate.entry, score: Math.round(score * 100) / 100, reasons, hasSignal };
  });

  const ranked = scored
    .filter((item) => item.hasSignal && item.score >= SKILL_ROUTING.minScore)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, SKILL_ROUTING.maxSupporting);

  const bySlug = new Map(candidates.map((candidate) => [candidate.entry.slug, candidate.entry]));
  const ordered: Omit<RouteSelection, 'excerpt'>[] = [];
  const seen = new Set<string>();
  for (const item of ranked) {
    for (const dependency of item.entry.meta.dependsOn ?? []) {
      const required = bySlug.get(dependency);
      if (!required || seen.has(required.slug)) continue;
      seen.add(required.slug);
      // A dependency that also matched on its own keeps its own score and reasons.
      const own = ranked.find((candidate) => candidate.entry.slug === required.slug);
      ordered.push({
        entry: required,
        score: own?.score ?? 0,
        reasons: [...(own?.reasons ?? []), `Required by ${item.entry.name}`],
        requiredBy: own ? null : item.entry.name,
      });
    }
    if (seen.has(item.entry.slug)) continue;
    seen.add(item.entry.slug);
    ordered.push({ entry: item.entry, score: item.score, reasons: item.reasons, requiredBy: null });
  }

  const selected: RouteSelection[] = [];
  let promptChars = 0;
  for (const item of ordered) {
    const excerpt = promptExcerpt(item.entry);
    if (promptChars + excerpt.length > SKILL_ROUTING.totalMaxChars) continue;
    promptChars += excerpt.length;
    selected.push({ ...item, excerpt });
  }
  return { considered: candidates.length, selected, promptChars };
}

/** Collects the strings, tags and priority from a step's input for routing. */
export function routingSignals(input: unknown): {
  text: string;
  tags: string[];
  priority: string | null;
} {
  const strings: string[] = [];
  const tags: string[] = [];
  let priority: string | null = null;
  let budget = SKILL_ROUTING.inputMaxChars;
  const visit = (value: unknown, key: string | null, depth: number) => {
    if (budget <= 0 || depth > 6 || value === null || value === undefined) return;
    if (typeof value === 'string') {
      if (key === 'priority' && !priority) priority = value;
      const slice = value.slice(0, budget);
      budget -= slice.length;
      strings.push(slice);
    } else if (Array.isArray(value)) {
      if (key === 'tags')
        tags.push(...value.filter((tag): tag is string => typeof tag === 'string'));
      value.forEach((item) => visit(item, key, depth + 1));
    } else if (typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value)) visit(child, childKey, depth + 1);
    }
  };
  visit(input, null, 0);
  return { text: strings.join('\n'), tags, priority };
}
