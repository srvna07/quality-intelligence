import { loadLibrary } from './skill-library.fixture';
import {
  promptExcerpt,
  routeSkills,
  routingSignals,
  tokenize,
  type CatalogEntry,
} from './skill-router';

const library = loadLibrary();

const CHECKOUT = `E-commerce checkout. As a shopper I want to pay for my cart with a saved card so that I can complete my order quickly.
Acceptance criteria: Orders over 100 USD get a 10% discount unless a coupon is applied. The payment gateway (Stripe) confirms the payment via webhook.
The order is saved in the database in a single transaction. Quantity must be between 1 and 10. Invalid card numbers are rejected with an error message.`;

const slugs = (stage: Parameters<typeof routeSkills>[1]['stage'], text: string, extra = {}) =>
  routeSkills(library, { stage, text, ...extra }).selected.map((item) => item.entry.slug);

describe('routeSkills', () => {
  it('picks a different, fitting set of skills for each step of a checkout requirement', () => {
    const analysis = slugs('requirement-analysis', CHECKOUT, { priority: 'critical' });
    const scenarios = slugs('test-scenario-design', CHECKOUT, { priority: 'critical' });
    const cases = slugs('test-case-generation', CHECKOUT);
    expect(analysis).toEqual(
      expect.arrayContaining(['business-rule-analysis', 'requirement-risk-assessment']),
    );
    expect(scenarios).toEqual(
      expect.arrayContaining(['third-party-integration-testing', 'negative-testing']),
    );
    expect(cases).toContain('negative-testing');
    // Workflow skills, standards and skills for other stages are never routed.
    for (const slug of [...analysis, ...scenarios, ...cases]) {
      const entry = library.find((candidate) => candidate.slug === slug)!;
      expect(entry.kind).toBe('knowledge');
    }
    expect(analysis).not.toContain('page-object-model-design');
  });

  it('selects nothing for input with no testing signal', () => {
    expect(slugs('test-case-generation', 'Show the profile name on the settings page.')).toEqual(
      [],
    );
  });

  it('puts dependencies before the skill that needs them', () => {
    const selected = routeSkills(library, {
      stage: 'test-case-generation',
      text: 'Password must be at least 8 and at most 64 characters.',
    }).selected;
    const order = selected.map((item) => item.entry.slug);
    expect(order.indexOf('equivalence-partitioning')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('equivalence-partitioning')).toBeLessThan(
      order.indexOf('boundary-value-analysis'),
    );
    const dependency = selected.find((item) => item.entry.slug === 'equivalence-partitioning');
    expect(dependency?.reasons.join(' ')).toMatch(/Required by|Matches|Mentions/);
  });

  it('only offers a project skill to its own project', () => {
    const base = library.find((entry) => entry.slug === 'boundary-value-analysis')!;
    const custom: CatalogEntry = {
      ...base,
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'ganga-sweets-billing',
      name: 'Ganga Sweets billing rules',
      scope: 'project',
      projectId: 'project-a',
      meta: { ...base.meta, triggers: ['sweet box'], keywords: ['sweets'], dependsOn: [] },
    };
    const entries = [...library, custom];
    const text = 'Every sweet box above 2 kg ships free.';
    const forA = routeSkills(entries, {
      stage: 'test-case-generation',
      text,
      projectId: 'project-a',
    });
    const forB = routeSkills(entries, {
      stage: 'test-case-generation',
      text,
      projectId: 'project-b',
    });
    expect(forA.selected.map((item) => item.entry.slug)).toContain('ganga-sweets-billing');
    expect(forB.selected.map((item) => item.entry.slug)).not.toContain('ganga-sweets-billing');
  });

  it('skips inactive skills', () => {
    const entries = library.map((entry) =>
      entry.slug === 'boundary-value-analysis' ? { ...entry, isActive: false } : entry,
    );
    const selected = routeSkills(entries, {
      stage: 'test-case-generation',
      text: 'Quantity between 1 and 10, at least 1 and at most 10.',
    }).selected.map((item) => item.entry.slug);
    expect(selected).not.toContain('boundary-value-analysis');
  });

  it('keeps the prompt within the character budget and caps the number of skills', () => {
    const outcome = routeSkills(library, { stage: 'test-scenario-design', text: CHECKOUT });
    expect(outcome.promptChars).toBeLessThanOrEqual(9000);
    expect(outcome.selected.filter((item) => !item.requiredBy).length).toBeLessThanOrEqual(4);
  });

  it('uses matching tags and priority as signals', () => {
    const outcome = routeSkills(library, {
      stage: 'test-scenario-design',
      text: 'Customers pay with a saved card. Priority: critical',
      priority: 'critical',
    });
    const risk = outcome.selected.find((item) => item.entry.slug === 'requirement-risk-assessment');
    expect(risk?.reasons.join(' ')).toContain('Priority is critical');
  });
});

describe('promptExcerpt', () => {
  it('includes only the method, techniques, checks and anti-patterns', () => {
    const entry = library.find((candidate) => candidate.slug === 'boundary-value-analysis')!;
    const excerpt = promptExcerpt(entry);
    expect(excerpt).toContain('### Method');
    expect(excerpt).toContain('### Anti-patterns');
    expect(excerpt).not.toContain('### Example');
    expect(promptExcerpt(entry, 200).length).toBeLessThanOrEqual(202);
  });
});

describe('routingSignals', () => {
  it('collects text, tags and priority from a step input', () => {
    const signals = routingSignals({
      requirement: {
        title: 'Pay',
        priority: 'high',
        tags: ['payments', 'checkout'],
        nested: { text: 'card' },
      },
    });
    expect(signals.priority).toBe('high');
    expect(signals.tags).toEqual(['payments', 'checkout']);
    expect(signals.text).toContain('card');
  });
});

describe('tokenize', () => {
  it('drops stopwords and folds plurals', () => {
    expect(tokenize('The users paid for boundaries')).toEqual(['paid', 'boundary']);
  });
});
