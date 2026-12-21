import { INVESTIGATION_NODES, routeAfterTriage } from './investigation.graph';

type RouteState = Parameters<typeof routeAfterTriage>[0];

const state = (category: string, runStatus: 'failed' | 'error', allowHealing = true) =>
  ({
    triage: { category },
    evidence: { runStatus },
    input: { allowHealing },
  }) as unknown as RouteState;

describe('failure investigation routing', () => {
  it('drafts a defect for product defects', () => {
    expect(routeAfterTriage(state('product_defect', 'failed'))).toBe(INVESTIGATION_NODES.defect);
  });

  it('proposes a script fix only for failed runs when healing is allowed', () => {
    expect(routeAfterTriage(state('script_defect', 'failed'))).toBe(INVESTIGATION_NODES.fix);
    expect(routeAfterTriage(state('script_defect', 'error'))).toBe(INVESTIGATION_NODES.finalize);
    expect(routeAfterTriage(state('script_defect', 'failed', false))).toBe(
      INVESTIGATION_NODES.finalize,
    );
  });

  it('finishes without side effects for flaky, environment and test data failures', () => {
    for (const category of ['flaky', 'environment', 'test_data']) {
      expect(routeAfterTriage(state(category, 'failed'))).toBe(INVESTIGATION_NODES.finalize);
    }
  });
});
