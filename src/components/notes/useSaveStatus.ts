import { useEffect, useState } from 'react';
import { useSync } from '@/context/SyncProvider.tsx';
import { useNoteOwed } from '@/hooks/data/useNoteOwed.ts';
import { type SaveStatus, saveStatus } from './saveStatus.ts';

export const SAVED_FLASH_MS = 1500;

/** `saves` counts the saves landed this open; the owed answer is read afresh after each. */
export function useSaveStatus(noteId: string, saves: number): SaveStatus {
  const owed = useNoteOwed(noteId, saves);
  const { active, status } = useSync();
  const [settledSave, setSettledSave] = useState(0);
  useEffect(() => {
    if (saves === 0) return;
    const timer = setTimeout(() => setSettledSave(saves), SAVED_FLASH_MS);
    return () => clearTimeout(timer);
  }, [saves]);
  return saveStatus({ saved: saves > 0, fresh: settledSave !== saves, active, status, owed });
}
