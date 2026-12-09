import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LocalStore } from '@/data/LocalStore.ts';
import { LocalStoreProvider } from '@/data/LocalStoreProvider.tsx';
import { note, syncAll } from '@/data/localStore.sync.contract.ts';
import { clearStore, renderHookWithStore, testStore } from '@/test/store.tsx';
import { useNoteOwed } from './useNoteOwed.ts';

/** A store whose `notes.owed` answers only when the test says, one handle per subscription. */
function heldStore() {
  const reads: Array<(owed: boolean) => void> = [];
  const store = {
    notes: {
      owed: () => ({
        subscribe: (next: (owed: boolean) => void) => {
          reads.push(next);
          return () => {};
        },
      }),
    },
  } as unknown as LocalStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(LocalStoreProvider, { store, children });
  return { reads, wrapper };
}

describe('useNoteOwed', () => {
  afterEach(clearStore);

  it('answers only from a read opened since the latest save', () => {
    const { reads, wrapper } = heldStore();
    const { result, rerender } = renderHook(({ since }) => useNoteOwed('n1', since), {
      wrapper,
      initialProps: { since: 0 },
    });
    expect(result.current).toBeUndefined();
    act(() => reads[0](false));
    expect(result.current).toBe(false);

    rerender({ since: 1 });
    expect(result.current).toBeUndefined();
    act(() => reads[0](true));
    expect(result.current).toBeUndefined();

    act(() => {
      reads[1](true);
      reads[1](false);
    });
    expect(result.current).toBe(false);
  });

  it("reads a save's write in its first answer", async () => {
    const row = note();
    await testStore.notes.add(row);
    await syncAll(testStore, 1);
    const seen: Array<boolean | undefined> = [];
    const { result, rerender } = renderHookWithStore(
      ({ since }: { since: number }) => {
        const owed = useNoteOwed(row.id, since);
        seen.push(owed);
        return owed;
      },
      { initialProps: { since: 0 } }
    );
    await waitFor(() => expect(result.current).toBe(false));

    await testStore.notes.update(row.id, () => ({ header: 'edited' }));
    seen.length = 0;
    rerender({ since: 1 });
    await waitFor(() => expect(result.current).toBe(true));
    expect(seen.filter((owed) => owed !== undefined)[0]).toBe(true);
  });
});
