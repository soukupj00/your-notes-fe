import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAVED_FLASH_MS, useSaveStatus } from './useSaveStatus.ts';

vi.mock('@/hooks/data/useNoteOwed.ts', () => ({ useNoteOwed: () => true }));
vi.mock('@/context/SyncProvider.tsx', () => ({
  useSync: () => ({ active: false, status: 'idle' }),
}));

describe('useSaveStatus', () => {
  afterEach(() => vi.useRealTimers());

  // Timed from the save, not from whatever renders it, so a remount cannot bring it back.
  it('says Saved for a moment after each save, then nothing', () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ saves }) => useSaveStatus('n1', saves), {
      initialProps: { saves: 1 },
    });
    expect(result.current).toBe('local');
    act(() => {
      vi.advanceTimersByTime(SAVED_FLASH_MS);
    });
    expect(result.current).toBe('none');

    rerender({ saves: 2 });
    expect(result.current).toBe('local');
  });
});
