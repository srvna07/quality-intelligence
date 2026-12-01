import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { messages } from '../config/messages';
import { renderWithProviders } from '../test/render';
import { DiffView } from './diff-view';

describe('DiffView', () => {
  it('reports when there are no differences', () => {
    renderWithProviders(<DiffView before={'a\nb'} after={'a\nb'} />);

    expect(screen.getByText(messages.common.noDifferences)).toBeInTheDocument();
  });

  it('marks added and removed lines', () => {
    renderWithProviders(<DiffView before={'keep\nold'} after={'keep\nnew'} />);
    const diff = screen.getByLabelText(messages.common.diffLabel);

    expect(diff).toHaveTextContent('- old');
    expect(diff).toHaveTextContent('+ new');
    expect(diff).toHaveTextContent('keep');
  });
});
