import type { SyncStatus } from '@/sync/loop.ts';

/** What the editor's header says about the open Note's writes (ADR 0029). */
export type SaveStatus = 'none' | 'local' | 'syncing' | 'synced' | 'waiting';

export function saveStatus({
  saved,
  fresh,
  active,
  status,
  owed,
}: {
  /** A save has landed during this open. */
  saved: boolean;
  /** The latest save landed a moment ago. */
  fresh: boolean;
  /** This Device is signed in and syncing. */
  active: boolean;
  status: SyncStatus;
  /** Whether the server is owed this Note, as read since the latest save; `undefined` until then. */
  owed: boolean | undefined;
}): SaveStatus {
  if (!saved) return 'none';
  if (!active) return fresh ? 'local' : 'none';
  if (owed === false) return 'synced';
  return status === 'offline' || status === 'error' ? 'waiting' : 'syncing';
}
