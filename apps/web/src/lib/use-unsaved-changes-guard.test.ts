import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

const dispatchUnload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('useUnsavedChangesGuard', () => {
  it('blocks unload only while there are unsaved changes', () => {
    const { rerender, unmount } = renderHook(({ dirty }) => useUnsavedChangesGuard(dirty), {
      initialProps: { dirty: false },
    });

    expect(dispatchUnload()).toBe(false);
    rerender({ dirty: true });
    expect(dispatchUnload()).toBe(true);
    unmount();
    expect(dispatchUnload()).toBe(false);
  });
});
