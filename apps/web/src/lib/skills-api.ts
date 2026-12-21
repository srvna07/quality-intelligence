import { SKILL_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  skillDashboardSchema,
  skillDetailSchema,
  skillExportSchema,
  skillLibraryEvaluationSchema,
  skillListSchema,
  skillQualitySchema,
  skillRouteResultSchema,
  skillToolListSchema,
  skillUsageSchema,
  skillVersionListSchema,
} from '@quality-intelligence/shared/types';
import type {
  SkillCreateInput,
  SkillDashboard,
  SkillDetail,
  SkillExport,
  SkillLibraryEvaluation,
  SkillQuality,
  SkillRouteRequest,
  SkillRouteResult,
  SkillSummary,
  SkillToolAvailability,
  SkillUsage,
  SkillVersion,
  SkillVersionInput,
} from '@quality-intelligence/shared/types';
import { jsonRequest } from './api-client';
import { authFetchJson } from './authorized-fetch';

/** Skill lists depend on the selected project, which adds that project's own skills. */
export const skillsQueryKey = ['skills'] as const;
export const skillKeys = {
  list: (projectId: string | null) => ['skills', 'list', projectId] as const,
  dashboard: (projectId: string | null) => ['skills', 'dashboard', projectId] as const,
  tools: ['skills', 'tools'] as const,
  evaluation: (projectId: string | null) => ['skills', 'evaluation', projectId] as const,
};
export const skillQueryKey = (skillId: string) => ['skills', skillId] as const;
export const skillVersionsQueryKey = (skillId: string) => ['skills', skillId, 'versions'] as const;
export const skillUsageQueryKey = (skillId: string) => ['skills', skillId, 'usage'] as const;
export const skillQualityQueryKey = (skillId: string) => ['skills', skillId, 'quality'] as const;

const postAction = { method: 'POST' } as const;

export async function listSkills(): Promise<SkillSummary[]> {
  return skillListSchema.parse(await authFetchJson(SKILL_API_ROUTES.list));
}

export async function getSkillDashboard(): Promise<SkillDashboard> {
  return skillDashboardSchema.parse(await authFetchJson(SKILL_API_ROUTES.dashboard));
}

export async function listSkillTools(): Promise<SkillToolAvailability[]> {
  return skillToolListSchema.parse(await authFetchJson(SKILL_API_ROUTES.tools));
}

export async function getSkillEvaluation(): Promise<SkillLibraryEvaluation> {
  return skillLibraryEvaluationSchema.parse(await authFetchJson(SKILL_API_ROUTES.evaluation));
}

export async function previewSkillRouting(request: SkillRouteRequest): Promise<SkillRouteResult> {
  return skillRouteResultSchema.parse(
    await authFetchJson(SKILL_API_ROUTES.route, jsonRequest('POST', request)),
  );
}

export async function getSkill(skillId: string): Promise<SkillDetail> {
  return skillDetailSchema.parse(await authFetchJson(SKILL_API_ROUTES.detail(skillId)));
}

export async function getSkillUsage(skillId: string): Promise<SkillUsage> {
  return skillUsageSchema.parse(await authFetchJson(SKILL_API_ROUTES.usage(skillId)));
}

export async function getSkillQuality(skillId: string): Promise<SkillQuality> {
  return skillQualitySchema.parse(await authFetchJson(SKILL_API_ROUTES.quality(skillId)));
}

export async function listSkillVersions(skillId: string): Promise<SkillVersion[]> {
  return skillVersionListSchema.parse(await authFetchJson(SKILL_API_ROUTES.versions(skillId)));
}

export async function createSkill(data: SkillCreateInput, imported = false): Promise<SkillDetail> {
  const route = imported ? SKILL_API_ROUTES.import : SKILL_API_ROUTES.create;
  return skillDetailSchema.parse(await authFetchJson(route, jsonRequest('POST', data)));
}

export async function saveSkillVersion(
  skillId: string,
  data: SkillVersionInput,
): Promise<SkillDetail> {
  return skillDetailSchema.parse(
    await authFetchJson(SKILL_API_ROUTES.versions(skillId), jsonRequest('POST', data)),
  );
}

export async function reviewSkillVersion(
  skillId: string,
  versionId: string,
  decision: 'approve' | 'reject',
  note?: string,
): Promise<SkillDetail> {
  const route =
    decision === 'approve'
      ? SKILL_API_ROUTES.approve(skillId, versionId)
      : SKILL_API_ROUTES.reject(skillId, versionId);
  return skillDetailSchema.parse(
    await authFetchJson(route, jsonRequest('POST', { note: note ?? null })),
  );
}

export async function setSkillActive(skillId: string, isActive: boolean): Promise<SkillDetail> {
  const route = isActive
    ? SKILL_API_ROUTES.activate(skillId)
    : SKILL_API_ROUTES.deactivate(skillId);
  return skillDetailSchema.parse(await authFetchJson(route, postAction));
}

export async function rollbackSkill(skillId: string, versionId: string): Promise<SkillDetail> {
  return skillDetailSchema.parse(
    await authFetchJson(SKILL_API_ROUTES.rollback(skillId), jsonRequest('POST', { versionId })),
  );
}

export async function exportSkills(skillId?: string): Promise<SkillExport> {
  const route = skillId ? SKILL_API_ROUTES.export(skillId) : SKILL_API_ROUTES.exportAll;
  return skillExportSchema.parse(await authFetchJson(route));
}

/** Saves an export in the browser as a file; one skill downloads as SKILL.md. */
export function downloadSkillExport(data: SkillExport, fileName: string) {
  const single = data.skills.length === 1;
  const body = single ? data.skills[0].content : JSON.stringify(data, null, 2);
  const blob = new Blob([body], { type: single ? 'text/markdown' : 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
