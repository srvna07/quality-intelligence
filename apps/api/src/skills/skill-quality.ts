import {
  KNOWLEDGE_SKILL_SECTIONS,
  SKILL_QUALITY_THRESHOLDS,
} from '@quality-intelligence/shared/tokens';
import type {
  SkillEvaluationResult,
  SkillQuality,
  SkillSecurityFinding,
} from '@quality-intelligence/shared/types';
import type { CatalogEntry } from './skill-router';

const LIST_ITEM = /^\s*(\d+\.|[-*])\s+\S/gm;
const NUMBERED_ITEM = /^\s*\d+\.\s+\S/gm;
const JSON_EXAMPLE = /```json\s*\n[\s\S]+?\n```/;
const MIN_STANDARD_LENGTH = 400;
const BLOCKED_SCORE_CAP = 30;
const WARN_PENALTY = 5;
const WARN_PENALTY_CAP = 15;
const EVALUATION_PENALTY = 10;
const EVALUATION_PENALTY_CAP = 20;

const count = (text: string | undefined, pattern: RegExp) =>
  (text ?? '').match(pattern)?.length ?? 0;

interface Check {
  points: number;
  passed: boolean;
  issue: string;
}

function knowledgeChecks(entry: CatalogEntry): {
  checks: Check[];
  sections: SkillQuality['sections'];
} {
  const sections = KNOWLEDGE_SKILL_SECTIONS.map((name) => ({
    name,
    present: (entry.sections.get(name) ?? '').length > 0,
  }));
  const sectionPoints = 50 / sections.length;
  const { meta } = entry;
  const checks: Check[] = [
    ...sections.map((section) => ({
      points: sectionPoints,
      passed: section.present,
      issue: `Add a "## ${section.name}" section`,
    })),
    { points: 4, passed: !!meta.domain, issue: 'Set a domain in the frontmatter' },
    { points: 3, passed: !!meta.category, issue: 'Set a category in the frontmatter' },
    {
      points: 5,
      passed: (meta.stages ?? []).length > 0,
      issue: 'List the workflow stages this skill supports, or no agent will ever load it',
    },
    { points: 5, passed: (meta.keywords ?? []).length >= 6, issue: 'Add at least 6 keywords' },
    {
      points: 4,
      passed: (meta.triggers ?? []).length >= 3,
      issue: 'Add at least 3 trigger phrases',
    },
    { points: 3, passed: (meta.tools ?? []).length > 0, issue: 'Name the tools this skill uses' },
    {
      points: 3,
      passed: (meta.standards ?? []).length > 0,
      issue: 'Name the standards it applies',
    },
    {
      points: 3,
      passed: (meta.evaluation ?? []).length > 0,
      issue: 'Add an evaluation sample so routing can be tested',
    },
    {
      points: 8,
      passed: count(entry.sections.get('Method'), NUMBERED_ITEM) >= 5,
      issue: 'Write the method as at least 5 numbered steps',
    },
    {
      points: 6,
      passed: count(entry.sections.get('Quality checks'), LIST_ITEM) >= 3,
      issue: 'List at least 3 quality checks',
    },
    {
      points: 6,
      passed: count(entry.sections.get('Anti-patterns'), LIST_ITEM) >= 3,
      issue: 'List at least 3 anti-patterns',
    },
  ];
  return { checks, sections };
}

function workflowChecks(entry: CatalogEntry): Check[] {
  const rules = entry.sections.get('Rules') ?? entry.sections.get('Method');
  return [
    { points: 30, passed: !!entry.meta.outputSchema, issue: 'Name the output schema' },
    { points: 25, passed: JSON_EXAMPLE.test(entry.body), issue: 'Add a worked JSON example' },
    {
      points: 25,
      passed: count(rules, LIST_ITEM) >= 5,
      issue: 'Write at least 5 rules',
    },
    { points: 10, passed: !!entry.meta.domain, issue: 'Set a domain in the frontmatter' },
    { points: 10, passed: !!entry.meta.category, issue: 'Set a category in the frontmatter' },
  ];
}

/**
 * Scores how complete and safe a skill is, from 0 to 100. Structure and metadata earn the
 * points; refused content caps the score, review warnings and failed routing samples cost points.
 */
export function assessSkillQuality(
  entry: CatalogEntry,
  findings: SkillSecurityFinding[],
  evaluations: SkillEvaluationResult[],
): SkillQuality {
  let checks: Check[];
  let sections: SkillQuality['sections'] = [];
  if (entry.kind === 'knowledge') {
    ({ checks, sections } = knowledgeChecks(entry));
  } else if (entry.kind === 'skill') {
    checks = workflowChecks(entry);
  } else {
    checks = [
      {
        points: 100,
        passed: entry.body.length >= MIN_STANDARD_LENGTH,
        issue: 'Write out the standard in full',
      },
    ];
  }

  let score = checks.reduce((sum, check) => sum + (check.passed ? check.points : 0), 0);
  const issues = checks.filter((check) => !check.passed).map((check) => check.issue);

  const warnings = findings.filter((finding) => finding.severity === 'warn').length;
  score -= Math.min(warnings * WARN_PENALTY, WARN_PENALTY_CAP);
  const failedEvaluations = evaluations.filter((evaluation) => !evaluation.selected);
  if (failedEvaluations.length > 0) {
    score -= Math.min(failedEvaluations.length * EVALUATION_PENALTY, EVALUATION_PENALTY_CAP);
    issues.push(`${failedEvaluations.length} routing sample(s) did not select this skill`);
  }
  if (findings.some((finding) => finding.severity === 'block')) {
    score = Math.min(score, BLOCKED_SCORE_CAP);
    issues.push('Contains text that tries to override platform rules');
  }

  const rounded = Math.max(0, Math.min(100, Math.round(score)));
  const level =
    rounded >= SKILL_QUALITY_THRESHOLDS.ready
      ? 'ready'
      : rounded >= SKILL_QUALITY_THRESHOLDS.review
        ? 'review'
        : 'incomplete';
  return { skillId: entry.id, score: rounded, level, sections, issues, findings, evaluations };
}
