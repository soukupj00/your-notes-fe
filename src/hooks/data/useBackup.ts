import { useState } from 'react';
import { useLocalStore } from '@/data/LocalStoreProvider.tsx';
import { useAction } from '@/hooks/useAction.ts';
import { importBackup, type ParsedBackup } from '@/lib/backup.ts';
import { type ExportOutcome, exportBackup } from '@/lib/export-backup.ts';

export function useBackup() {
  const store = useLocalStore();
  return {
    exportBackup: (suffix?: string) => exportBackup(store, suffix),
    importBackup: (backup: ParsedBackup) => importBackup(store, backup),
    deviceIsEmpty: () => store.isEmpty(),
  };
}

/** "Save a Backup" as one user act: `busy` while the file is built, a toast when it lands. */
export function useSaveBackup(): { busy: boolean; save: () => Promise<boolean> } {
  const backup = useBackup();
  const { busy, run } = useAction();
  const save = () =>
    run(async () => (await backup.exportBackup()) === 'saved', {
      success: 'settings.backup.exported',
      failure: 'settings.backup.error.unknown',
    });
  return { busy, save };
}

/**
 * "Save a Backup first", offered by a confirm whose act can lose data, ticked by default.
 * `backupFirst` is `null` while the Device holds nothing to save, and then no box is shown.
 */
export function useBackupFirst(suffix: string) {
  const backup = useBackup();
  const [backupFirst, setBackupFirst] = useState<boolean | null>(true);

  /** Before the dialog opens. */
  const prepare = async () => setBackupFirst((await backup.deviceIsEmpty()) ? null : true);

  /**
   * At confirm, before the act. `refilled`: the Device was empty when the dialog opened and holds
   * something now (a first pull, another tab), so the box is offered again and the act waits.
   */
  const save = async (): Promise<ExportOutcome | 'skipped' | 'refilled'> => {
    if (backupFirst === null && !(await backup.deviceIsEmpty())) {
      setBackupFirst(true);
      return 'refilled';
    }
    return backupFirst ? backup.exportBackup(suffix) : 'skipped';
  };

  return { backupFirst, setBackupFirst, prepare, save };
}
