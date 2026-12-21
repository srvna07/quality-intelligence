import { describe, expect, it } from 'vitest';
import { renderPage } from '../../test/app-providers';
import { AppSidebar } from './app-sidebar';

describe('AppSidebar', () => {
  it('paints the navigation in its own tint, distinct from the page and cards', () => {
    renderPage(<AppSidebar collapsed={false} />);
    const paper = document.querySelector('.MuiDrawer-paper') as HTMLElement;
    expect(paper).not.toBeNull();
    const background = getComputedStyle(paper).backgroundColor;
    expect(background).toBe('rgb(225, 227, 238)');
    expect(background).not.toBe('rgb(255, 255, 255)');
  });
});
