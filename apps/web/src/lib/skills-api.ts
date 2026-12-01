import { SKILL_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  skillDetailSchema,
  skillListSchema,
  skillVersionListSchema,
} from '@quality-intelligence/shared/types';
import type {
  SkillDetail,
  SkillSummary,
  SkillVersion,
  SkillVersionInput,
} from '@quality-intelligence/shared/types';
import { jsonRequest } from './api-client';
import { authFetchJson } from './authorized-fetch';

export const skillsQueryKey = ['skills'] as const;
export const skillQueryKey = (skillId: string) => ['skills', skillId] as const;
export const skillVersionsQueryKey = (skillId: string) => ['skills', skillId, 'versions'] as const;

const postAction = { method: 'POST' } as const;

export async function listSkills(): Promise<SkillSummary[]> {
  return skillListSchema.parse(await authFetchJson(SKILL_API_ROUTES.list));
}

export async function getSkill(skillId: string): Promise<SkillDetail> {
  return skillDetailSchema.parse(await authFetchJson(SKILL_API_ROUTES.detail(skillId)));
}

export async function listSkillVersions(skillId: string): Promise<SkillVersion[]> {
  return skillVersionListSchema.parse(await authFetchJson(SKILL_API_ROUTES.versions(skillId)));
}

export async function saveSkillVersion(
  skillId: string,
  data: SkillVersionInput,
): Promise<SkillDetail> {
  return skillDetailSchema.parse(
    await authFetchJson(SKILL_API_ROUTES.versions(skillId), jsonRequest('POST', data)),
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
