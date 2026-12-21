import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ColorModeProvider } from '../theme/color-mode';

export const withProviders = (ui: ReactElement, initialPath = '/') => (
  <ColorModeProvider>
    <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
  </ColorModeProvider>
);

export function renderWithProviders(ui: ReactElement, initialPath = '/') {
  return render(withProviders(ui, initialPath));
}
