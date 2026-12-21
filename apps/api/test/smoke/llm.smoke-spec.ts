import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { requirementAnalysisOutputSchema } from '@quality-intelligence/shared/types';
import { LlmService } from '../../src/ai/llm.service';
import { UNTRUSTED_INPUT_POLICY } from '../../src/ai/prompt-safety';

/**
 * Calls the real LiteLLM gateway (and through it Gemini). Run with `pnpm test:smoke` once the
 * gateway is up and GEMINI_API_KEY is set in apps/llm-gateway/.env.
 */
const ENV_FILE = '.env';
const SKILLS_DIR = join(__dirname, '..', '..', '..', '..', 'skills');
const SKILL_FILES = ['shared/qa-standards.md', 'requirement-analysis/SKILL.md'];
const SAMPLE_STORY = [
  'Title: Reset a forgotten password',
  'As a registered user I want to reset my password from the sign-in page so that I can get back into my account.',
  'Acceptance criteria:',
  'Given a registered email when I request a reset then I receive a single-use link valid for 30 minutes',
  'Given an expired link when I open it then I am asked to request a new one',
].join('\n');

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

describe.skipIf(!process.env.LLM_BASE_URL)('LLM gateway smoke test (real model)', () => {
  it('lists the configured model aliases', async () => {
    const models = await new LlmService().listModels();
    expect(models).toContain(process.env.LLM_MODEL ?? 'qi-default');
  });

  it('returns a requirement analysis that matches the shared schema', async () => {
    const system = [
      ...SKILL_FILES.map((file) => readFileSync(join(SKILLS_DIR, file), 'utf8')),
      UNTRUSTED_INPUT_POLICY,
    ].join('\n\n');

    const analysis = await new LlmService().generateJson({
      label: 'smoke requirement analysis',
      system,
      prompt: SAMPLE_STORY,
      schema: requirementAnalysisOutputSchema,
    });

    expect(analysis.functionalPoints.length).toBeGreaterThan(0);
  });
});
