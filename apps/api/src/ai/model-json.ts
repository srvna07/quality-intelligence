import type { ZodError } from 'zod';

const CODE_FENCE = /^```(?:json)?\s*([\s\S]*?)\s*```$/;
const MAX_FEEDBACK_ISSUES = 10;

export function parseModelJson(text: string): unknown {
  const trimmed = text.trim();
  const unfenced = CODE_FENCE.exec(trimmed)?.[1] ?? trimmed;
  try {
    return JSON.parse(unfenced);
  } catch {
    return undefined;
  }
}

export function validationFeedback(error: ZodError): string {
  const issues = error.issues
    .slice(0, MAX_FEEDBACK_ISSUES)
    .map((issue) => `- ${issue.path.join('.') || 'root'}: ${issue.message}`)
    .join('\n');
  return `Your previous reply was not valid. Fix these problems and reply again with a single JSON object only:\n${issues}`;
}
