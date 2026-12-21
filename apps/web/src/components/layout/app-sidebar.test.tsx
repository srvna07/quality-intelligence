import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  NAV_COLOR_LABELS,
  NAV_COLOR_STORAGE_KEY,
  NAV_INTENSITIES,
} from '@quality-intelligence/shared/tokens';
import { renderPage } from '../../test/app-providers';
import { AppSidebar } from './app-sidebar';
import { qualityMessages } from '../../config/quality-messages';
import { NavColorPicker } from './nav-color-picker';

const navBackground = () =>
  getComputedStyle(document.querySelector('.MuiDrawer-paper') as HTMLElement).backgroundColor;

describe('AppSidebar', () => {
  it('paints the navigation in its own tint, distinct from the page and cards', () => {
    renderPage(<AppSidebar collapsed={false} />);
    const paper = document.querySelector('.MuiDrawer-paper') as HTMLElement;
    expect(paper).not.toBeNull();
    const background = getComputedStyle(paper).backgroundColor;
    expect(background).toBe('rgb(225, 227, 238)');
    expect(background).not.toBe('rgb(255, 255, 255)');
  });

  it('applies a chosen color at once and remembers it', async () => {
    const view = renderPage(
      <>
        <AppSidebar collapsed={false} />
        <NavColorPicker />
      </>,
    );
    const before = navBackground();

    await userEvent.click(screen.getByRole('radio', { name: NAV_COLOR_LABELS.mint }));

    const chosen = navBackground();
    expect(chosen).not.toBe(before);
    expect(window.localStorage.getItem(NAV_COLOR_STORAGE_KEY)).toBe(JSON.stringify('mint'));

    view.unmount();
    renderPage(<AppSidebar collapsed={false} />);
    expect(navBackground()).toBe(chosen);
  });

  it('hides intensity until asked, then darkens the navigation with white text', async () => {
    renderPage(
      <>
        <AppSidebar collapsed={false} />
        <NavColorPicker />
      </>,
    );
    const { navCustomize, navReset } = qualityMessages.account;
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: navCustomize }));
    fireEvent.change(screen.getByRole('slider'), { target: { value: NAV_INTENSITIES.length - 1 } });

    expect(navBackground()).toBe('rgb(26, 36, 83)');
    const link = document.querySelector('.MuiDrawer-paper a:not(.Mui-selected)') as HTMLElement;
    expect(getComputedStyle(link).color).toBe('rgb(255, 255, 255)');

    await userEvent.click(screen.getByRole('button', { name: navReset }));
    expect(navBackground()).toBe('rgb(225, 227, 238)');
  });

  it('falls back to the default color when the stored value is unknown', () => {
    window.localStorage.setItem(NAV_COLOR_STORAGE_KEY, JSON.stringify('black'));
    renderPage(<AppSidebar collapsed={false} />);

    expect(navBackground()).toBe('rgb(225, 227, 238)');
  });
});
