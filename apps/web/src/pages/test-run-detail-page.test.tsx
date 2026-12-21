import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { TestRunDetail } from '@quality-intelligence/shared/types';
import { messages } from '../config/messages';
import { TEST_PROJECT_ID, renderPage } from '../test/app-providers';
import TestRunDetailPage from './test-run-detail-page';

vi.mock('../lib/runs-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/runs-api')>()),
  getRun: vi.fn(),
}));
vi.mock('../lib/use-artifact-url', () => ({
  useArtifactUrl: () => ({ url: null }),
  downloadArtifact: vi.fn(),
}));
vi.mock('../components/quality/investigation-panel', () => ({ InvestigationPanel: () => null }));

const api = await import('../lib/runs-api');

const assertion =
  'AssertionError: Locator expected to have text "Featured Products" Actual value: "Shop by Category"';

const failedRun: TestRunDetail = {
  id: '00000000-0000-4000-8000-000000000501',
  projectId: TEST_PROJECT_ID,
  environmentId: '00000000-0000-4000-8000-000000000502',
  environmentName: 'Production',
  scriptId: '00000000-0000-4000-8000-000000000503',
  scriptFileName: 'test_landing_page_alignment.py',
  scriptVersion: 2,
  testCaseTitle: 'Landing page sections line up on desktop',
  status: 'failed',
  startedAt: new Date('2026-12-21T12:30:00Z'),
  finishedAt: new Date('2026-12-21T12:30:40Z'),
  durationMs: 40000,
  errorMessage: null,
  failure: {
    test: 'test_landing_page_alignment.py::test_sections',
    message: assertion,
    traceback: 'test_landing_page_alignment.py:20: in test_sections',
  },
  artifacts: [],
  createdAt: new Date('2026-12-21T12:30:00Z'),
  logs: 'Step: Navigate to the landing page',
  steps: [
    {
      title: 'Navigate to the landing page',
      status: 'failed',
      durationMs: 13000,
      error: assertion,
    },
    { title: 'test_sections', status: 'failed', durationMs: 13500, error: assertion },
  ],
};

Element.prototype.scrollTo = vi.fn();

describe('TestRunDetailPage', () => {
  it('says which step failed and why, next to the step and at the top', async () => {
    vi.mocked(api.getRun).mockResolvedValue(failedRun);
    renderPage(<TestRunDetailPage />);

    expect(await screen.findByText(messages.runs.whyFailed)).toBeInTheDocument();
    expect(
      screen.getByText(messages.runs.failedAtStep('Navigate to the landing page')),
    ).toBeInTheDocument();
    expect(screen.getAllByText(assertion).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByLabelText(messages.runs.failure)).toHaveTextContent('in test_sections');
  });
});
