import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { NAV_LABELS, NAV_ROUTES } from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { renderWithProviders } from '../../test/render';
import { PipelineStepper } from './pipeline-stepper';
import { RunTrendChart } from './run-trend-chart';

const counts = {
  requirements: 4,
  scenarios: 9,
  approvedScenarios: 6,
  testCases: 12,
  approvedTestCases: 10,
  scripts: 3,
  runs: 7,
};

describe('PipelineStepper', () => {
  it('shows every stage with its count and navigates on click', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/" element={<PipelineStepper counts={counts} />} />
        <Route path={NAV_ROUTES.testCases} element={<p>cases page</p>} />
      </Routes>,
    );
    const pipeline = screen.getByRole('navigation', { name: messages.dashboard.pipelineLabel });

    expect(within(pipeline).getAllByRole('button')).toHaveLength(5);
    expect(within(pipeline).getByText(messages.dashboard.approved(6))).toBeInTheDocument();

    await userEvent.click(
      within(pipeline).getByRole('button', { name: new RegExp(NAV_LABELS.testCases) }),
    );

    expect(screen.getByText('cases page')).toBeInTheDocument();
  });
});

describe('RunTrendChart', () => {
  it('exposes an accessible table with only the days that had runs', () => {
    renderWithProviders(
      <RunTrendChart
        points={[
          { date: '2026-11-28', passed: 0, failed: 0 },
          { date: '2026-11-29', passed: 3, failed: 1 },
          { date: '2026-11-30', passed: 2, failed: 0 },
        ]}
      />,
    );
    const table = screen.getByRole('table', { name: messages.dashboard.trendLabel });

    expect(screen.getByRole('img', { name: messages.dashboard.trendLabel })).toBeInTheDocument();
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByText('11-29')).toBeInTheDocument();
  });
});

describe('RunTrendChart without runs', () => {
  it('shows a short message instead of empty bars', () => {
    renderWithProviders(<RunTrendChart points={[{ date: '2026-11-30', passed: 0, failed: 0 }]} />);

    expect(screen.getByText(messages.dashboard.noRuns)).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
