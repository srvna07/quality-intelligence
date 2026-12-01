import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ColorModeProvider } from '../theme/color-mode';
import { ROUTER_FUTURE } from '../config/router';

export function renderWithProviders(ui: ReactElement, initialPath = '/') {
  return render(
    <ColorModeProvider>
      <MemoryRouter initialEntries={[initialPath]} future={ROUTER_FUTURE}>
        {ui}
      </MemoryRouter>
    </ColorModeProvider>,
  );
}
