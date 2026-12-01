import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Requirement } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { renderWithProviders } from '../../test/render';
import { RequirementCard } from './requirement-card';

const imported: Requirement = {
  id: '00000000-0000-4000-8000-000000000001',
  projectId: '00000000-0000-4000-8000-000000000002',
  title: 'Reset a forgotten password',
  description: 'Users reset their password from the sign-in page.',
  acceptanceCriteria: '',
  priority: 'high',
  tags: ['auth'],
  source: 'azure_devops',
  externalId: '1024',
  externalUrl: 'https://dev.azure.com/org/project/_workitems/edit/1024',
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('RequirementCard', () => {
  it('keeps the external link outside the card button so they do not nest', async () => {
    const onOpen = vi.fn();
    renderWithProviders(<RequirementCard requirement={imported} onOpen={onOpen} />);
    const card = screen.getByRole('button', { name: new RegExp(imported.title) });
    const link = screen.getByRole('link', { name: messages.requirements.openExternal });

    expect(card).not.toContainElement(link);
    expect(link).toHaveAttribute('href', imported.externalUrl);
    await userEvent.click(link);
    expect(onOpen).not.toHaveBeenCalled();
    await userEvent.click(card);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
