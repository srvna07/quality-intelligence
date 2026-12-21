import { retryAfterSeconds } from '../external-http';
import { wiqlString } from './azure-devops.connector';
import { priorityFromLabels, searchTerms, splitIssueBody } from './github.connector';

describe('GitHub issue parsing', () => {
  it('takes acceptance criteria from their own section and keeps the rest as description', () => {
    const body = [
      'Users can reset a password.',
      '',
      '## Acceptance criteria',
      '- A link is emailed',
      '- The link expires after 30 minutes',
      '',
      '## Notes',
      'Design is in Figma.',
    ].join('\r\n');
    const parsed = splitIssueBody(body);
    expect(parsed.acceptanceCriteria).toBe(
      '- A link is emailed\n- The link expires after 30 minutes',
    );
    expect(parsed.description).toContain('Users can reset a password.');
    expect(parsed.description).toContain('Design is in Figma.');
    expect(parsed.description).not.toContain('expires');
  });

  it('falls back to task-list checkboxes when there is no heading', () => {
    const parsed = splitIssueBody('Do it\n- [ ] first\n- [x] second');
    expect(parsed.acceptanceCriteria).toBe('- first\n- second');
  });

  it('reads priority from common label styles', () => {
    expect(priorityFromLabels(['bug', 'priority: high'])).toBe('high');
    expect(priorityFromLabels(['P0'])).toBe('critical');
    expect(priorityFromLabels(['prio-low'])).toBe('low');
    expect(priorityFromLabels(['urgent'])).toBe('critical');
    expect(priorityFromLabels(['enhancement'])).toBe('medium');
  });

  it('builds search terms without stop words or duplicates', () => {
    const terms = searchTerms('The checkout total is wrong when the discount code is applied');
    expect(terms).not.toContain('the');
    expect(terms).toContain('checkout');
    expect(new Set(terms).size).toBe(terms.length);
    expect(terms.length).toBeLessThanOrEqual(6);
  });
});

describe('Azure DevOps WIQL', () => {
  it('escapes single quotes so titles cannot break out of the query', () => {
    expect(wiqlString("O'Brien' OR 1=1 --")).toBe("'O''Brien'' OR 1=1 --'");
  });
});

describe('rate limit handling', () => {
  it('reads Retry-After seconds, HTTP dates and GitHub reset headers', () => {
    const now = Date.parse('2026-12-21T10:00:00Z');
    expect(retryAfterSeconds(new Headers({ 'retry-after': '7' }), now)).toBe(7);
    expect(
      retryAfterSeconds(new Headers({ 'retry-after': 'Mon, 21 Dec 2026 10:00:30 GMT' }), now),
    ).toBe(30);
    expect(
      retryAfterSeconds(
        new Headers({
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(now / 1000) + 45),
        }),
        now,
      ),
    ).toBe(45);
    expect(retryAfterSeconds(new Headers(), now)).toBe(0);
  });
});
