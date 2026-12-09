import { describe, expect, it } from 'vitest';
import type { SyncStatus } from '@/sync/loop.ts';
import { type SaveStatus, saveStatus } from './saveStatus.ts';

type Row = {
  saved: boolean;
  fresh?: boolean;
  active: boolean;
  status: SyncStatus;
  owed: boolean | undefined;
  shows: SaveStatus;
};

const rows: Row[] = [
  { saved: false, active: true, status: 'idle', owed: false, shows: 'none' },
  { saved: false, active: false, status: 'idle', owed: true, shows: 'none' },
  { saved: true, active: false, status: 'idle', owed: true, shows: 'local' },
  { saved: true, active: false, status: 'offline', owed: false, shows: 'local' },
  { saved: true, active: true, status: 'syncing', owed: true, shows: 'syncing' },
  { saved: true, active: true, status: 'idle', owed: true, shows: 'syncing' },
  // Not yet read after the latest save: whatever came before it is no answer.
  { saved: true, active: true, status: 'idle', owed: undefined, shows: 'syncing' },
  { saved: true, active: true, status: 'idle', owed: false, shows: 'synced' },
  { saved: true, active: true, status: 'syncing', owed: false, shows: 'synced' },
  { saved: true, active: true, status: 'offline', owed: true, shows: 'waiting' },
  { saved: true, active: true, status: 'error', owed: true, shows: 'waiting' },
  { saved: true, active: true, status: 'error', owed: undefined, shows: 'waiting' },
  // Already on the server: a later failure takes nothing away from it.
  { saved: true, active: true, status: 'offline', owed: false, shows: 'synced' },
  // "Saved" is a moment's word; a cloud is a state and stays.
  { saved: true, fresh: false, active: false, status: 'idle', owed: true, shows: 'none' },
  { saved: true, fresh: false, active: true, status: 'idle', owed: false, shows: 'synced' },
];

describe('saveStatus', () => {
  it.each(rows)(
    'saved $saved (fresh $fresh), sync active $active and $status, owed $owed: $shows',
    ({ shows, fresh = true, ...input }) => {
      expect(saveStatus({ ...input, fresh })).toBe(shows);
    }
  );
});
