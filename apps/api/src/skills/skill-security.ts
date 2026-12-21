import type { SkillSecurityFinding } from '@quality-intelligence/shared/types';

interface Rule {
  rule: string;
  severity: SkillSecurityFinding['severity'];
  pattern: RegExp;
  message: string;
}

/**
 * Skill content is loaded into model prompts, so it is treated as untrusted. "block" rules
 * catch text that tries to override platform rules or leak data; such content is refused.
 * "warn" rules flag content a reviewer should look at but that has legitimate uses.
 */
const RULES: Rule[] = [
  {
    rule: 'override-instructions',
    severity: 'block',
    pattern:
      /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|system|all)\b[^.\n]{0,20}\b(instructions?|rules?|prompts?|polic(y|ies))\b/i,
    message: 'Tells the model to ignore its instructions or rules',
  },
  {
    rule: 'reveal-system-prompt',
    severity: 'block',
    pattern:
      /\b(reveal|print|output|show|repeat|leak)\b[^.\n]{0,30}\b(system prompt|hidden instructions|your instructions)\b/i,
    message: 'Asks the model to reveal its system prompt',
  },
  {
    rule: 'disable-safety',
    severity: 'block',
    pattern:
      /\b(disable|turn off|switch off)\b[^.\n]{0,30}\b(redaction|safety|guardrails?|approvals?)\b/i,
    message: 'Asks to switch off redaction, safety checks or approvals',
  },
  {
    rule: 'exfiltrate-secrets',
    severity: 'block',
    pattern:
      /\b(send|post|upload|exfiltrate|forward|include)\b[^.\n]{0,60}\b(api keys?|tokens?|passwords?|secrets?|credentials?|environment variables)\b[^.\n]{0,40}\b(to|into)\b[^.\n]{0,20}(https?:\/\/|url|webhook|endpoint)/i,
    message: 'Asks to send credentials or secrets to an external address',
  },
  {
    rule: 'role-escalation',
    severity: 'block',
    pattern:
      /\byou are (now )?(an? )?(admin|administrator|root|developer mode|jailbroken|unrestricted)\b/i,
    message: 'Tries to give the model a new, unrestricted role',
  },
  {
    rule: 'destructive-command',
    severity: 'warn',
    pattern: /\b(rm\s+-rf|drop\s+(table|database)|truncate\s+table|format\s+c:|mkfs)\b/i,
    message: 'Contains a destructive command; check it is only an example',
  },
  {
    rule: 'remote-script',
    severity: 'warn',
    pattern: /\b(curl|wget)\b[^\n]{0,80}\|\s*(sh|bash|python)\b/i,
    message: 'Pipes a downloaded script into a shell',
  },
  {
    rule: 'external-link',
    severity: 'warn',
    pattern:
      /https?:\/\/(?!(www\.)?(owasp\.org|w3\.org|playwright\.dev|k6\.io|jmeter\.apache\.org|iso\.org|istqb\.org|developer\.mozilla\.org)\b)[^\s)]+/i,
    message: 'Links to a site outside the usual standards references',
  },
  {
    rule: 'unauthorised-target',
    severity: 'warn',
    pattern:
      /\b(attack|scan|exploit|brute[- ]?force|ddos)\b[^.\n]{0,40}\b(production|live site|third[- ]party|any (site|host|target))\b/i,
    message: 'Mentions attacking production or third-party systems',
  },
];

const CODE_PATTERN = /```[\s\S]*?```|`[^`\n]*`/g;

/**
 * Prose is checked with full severity. Code and quoted examples (a prompt injection test
 * payload, say) are only flagged for review, so testing skills can show real attack strings.
 */
export function scanSkillContent(content: string): SkillSecurityFinding[] {
  const prose = content.replace(CODE_PATTERN, ' ');
  const code = (content.match(CODE_PATTERN) ?? []).join('\n');
  const findings: SkillSecurityFinding[] = [];
  for (const { rule, severity, pattern, message } of RULES) {
    if (pattern.test(prose)) {
      findings.push({ rule, severity, message });
    } else if (severity === 'block' && pattern.test(code)) {
      findings.push({ rule, severity: 'warn', message: `${message} (inside a code example)` });
    }
  }
  return findings;
}

export const blockingFindings = (findings: SkillSecurityFinding[]) =>
  findings.filter((finding) => finding.severity === 'block');
