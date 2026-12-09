import { useEffect, useState } from 'react';
import { useLocalStore } from '@/data/LocalStoreProvider.tsx';

/**
 * Whether the server is still owed anything of this Note, live (ADR 0029).
 * Each `since` opens a fresh read and only its answers count, so after a save the first answer
 * already includes that save's write; `undefined` until it arrives.
 */
export function useNoteOwed(noteId: string, since: number): boolean | undefined {
  const store = useLocalStore();
  const [read, setRead] = useState<{ noteId: string; since: number; owed: boolean }>();
  useEffect(
    () => store.notes.owed(noteId).subscribe((owed) => setRead({ noteId, since, owed })),
    [store, noteId, since]
  );
  return read?.noteId === noteId && read.since === since ? read.owed : undefined;
}
