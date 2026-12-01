import { BadRequestException, Injectable } from '@nestjs/common';
import {
  AI_MESSAGES,
  SKILL_SLUGS,
  type AiOutputSchemaName,
  type SkillSlug,
} from '@quality-intelligence/shared/tokens';
import { AI_OUTPUT_SCHEMAS } from '@quality-intelligence/shared/types';
import { SkillsService } from '../skills/skills.service';

const SECTION_SEPARATOR = '\n\n---\n\n';
const OUTPUT_INSTRUCTION =
  'Reply with a single JSON object that matches the output schema of this skill. No prose and no markdown fences.';
const INPUT_HEADING = 'Input:';

export interface SkillPrompt<K extends AiOutputSchemaName> {
  system: string;
  skillVersionId: string;
  schema: (typeof AI_OUTPUT_SCHEMAS)[K];
}

export const buildInputPrompt = (input: Record<string, unknown>) =>
  `${INPUT_HEADING}\n${JSON.stringify(input, null, 2)}`;

@Injectable()
export class SkillPromptService {
  constructor(private readonly skills: SkillsService) {}

  async load<K extends AiOutputSchemaName>(slug: SkillSlug, expected: K): Promise<SkillPrompt<K>> {
    const [standards, skill] = await Promise.all([
      this.skills.getActivePrompt(SKILL_SLUGS.qaStandards),
      this.skills.getActivePrompt(slug),
    ]);
    if (skill.outputSchema !== expected) {
      throw new BadRequestException(AI_MESSAGES.skillSchemaMismatch(slug, expected));
    }
    return {
      system: [standards.content, skill.content, OUTPUT_INSTRUCTION].join(SECTION_SEPARATOR),
      skillVersionId: skill.versionId,
      schema: AI_OUTPUT_SCHEMAS[expected],
    };
  }

  async standards(): Promise<string> {
    return (await this.skills.getActivePrompt(SKILL_SLUGS.qaStandards)).content;
  }
}
