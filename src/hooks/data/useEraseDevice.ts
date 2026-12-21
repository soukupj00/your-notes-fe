import { useState } from 'react';
import { SYNC_META_KEYS } from '@/data/LocalStore.ts';
import { useLocalStore } from '@/data/LocalStoreProvider.tsx';
import { useAsyncEffect } from '@/hooks/useAsyncEffect.ts';

/** The last step of a sign-out: ask `useSync().owes()` first, or what was not synced is lost. */
export function useEraseDevice(): () => Promise<void> {
  const store = useLocalStore();
  return () => store.clear();
}

/**
 * The Account this Device's store is attached to, `null` for none, `undefined` until read.
 * `meta` is not live, so each new `since` reads it again.
 */
export function useAttachedAccount(since: unknown): string | null | undefined {
  const store = useLocalStore();
  const [account, setAccount] = useState<string | null>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: `since` is the trigger
  useAsyncEffect(
    async (alive) => {
      const found = (await store.meta.get<string>(SYNC_META_KEYS.accountId)) ?? null;
      if (alive()) setAccount(found);
    },
    [store, since]
  );
  return account;
}

/**
 * "Delete all data". Reloads at once, so no provider writes its in-memory copy of a Preference
 * back (CLAUDE.md, Theming).
 */
export function useEraseAllData(): () => Promise<void> {
  const eraseDevice = useEraseDevice();
  return async () => {
    await eraseDevice();
    localStorage.clear();
    sessionStorage.clear();
    window.location.replace('/');
  };
}
