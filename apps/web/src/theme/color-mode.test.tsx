import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { COLOR_MODE_STORAGE_KEY } from '@quality-intelligence/shared/tokens';
import { ColorModeProvider, useColorMode } from './color-mode';

function ModeSwitch() {
  const { mode, toggle } = useColorMode();
  return <button onClick={toggle}>{mode}</button>;
}

const renderSwitch = () =>
  render(
    <ColorModeProvider>
      <ModeSwitch />
    </ColorModeProvider>,
  );

describe('ColorModeProvider', () => {
  it('defaults to light and persists the toggled mode', async () => {
    renderSwitch();

    await userEvent.click(screen.getByRole('button', { name: 'light' }));

    expect(screen.getByRole('button', { name: 'dark' })).toBeInTheDocument();
    expect(window.localStorage.getItem(COLOR_MODE_STORAGE_KEY)).toBe(JSON.stringify('dark'));
  });

  it('restores a stored mode', () => {
    window.localStorage.setItem(COLOR_MODE_STORAGE_KEY, JSON.stringify('dark'));
    renderSwitch();

    expect(screen.getByRole('button', { name: 'dark' })).toBeInTheDocument();
  });
});
