import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { icons } from '@/components/icons';
import { Button } from '@/components/ui/button.tsx';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog.tsx';
import { LabeledCheckbox } from '@/components/ui/LabeledCheckbox.tsx';
import { Spinner } from '@/components/ui/Spinner.tsx';
import { useAccount } from '@/context/AccountProvider.tsx';
import { useBackupFirst } from '@/hooks/data/useBackup.ts';
import { useEraseAllData } from '@/hooks/data/useEraseDevice.ts';
import { useAction } from '@/hooks/useAction.ts';
import { SettingsRow, SettingsSection } from './SettingsSection.tsx';

/**
 * Signed in, Sign out already erases the Device and refuses while the server is owed anything, so
 * it is the way there. Otherwise the erase is offered, warning when the store still holds an
 * Account's Notes, whose unsynced changes go with it.
 */
export function EraseAllDataSection({ holdsAccountNotes }: { holdsAccountNotes: boolean }) {
  const { t } = useTranslation();
  const { status } = useAccount();
  const eraseAllData = useEraseAllData();
  const erasing = useAction();
  const { backupFirst, setBackupFirst, prepare, save } = useBackupFirst('-before-erase');
  // `check-file`: the Backup went to the browser's download, which cannot say it landed.
  const [dialog, setDialog] = useState<'closed' | 'confirm' | 'check-file'>('closed');
  const id = useId();

  const ask = async () => {
    await prepare();
    setDialog('confirm');
  };

  const erase = () =>
    void erasing.run(
      async () => {
        const saved = await save();
        if (saved === 'refilled') {
          setDialog('confirm');
          return false;
        }
        if (saved === 'cancelled') {
          toast.info(t('settings.erase.cancelled'));
          return false;
        }
        if (saved === 'unconfirmed') {
          setBackupFirst(false);
          setDialog('check-file');
          return false;
        }
        await eraseAllData();
      },
      { failure: 'settings.backup.error.unknown' }
    );

  const Trash = icons.Trash2;
  const description = t(
    dialog === 'check-file'
      ? 'settings.erase.confirm.checkFile'
      : 'settings.erase.confirm.description'
  );

  if (status === 'checking') return null;
  if (status === 'signed-in') {
    return (
      <Link
        to="/settings/account"
        className="-mt-4 flex min-h-11 w-fit items-center px-1 text-muted-foreground text-xs underline underline-offset-2 hover:text-foreground"
      >
        {t('settings.erase.signOutFirst')}
      </Link>
    );
  }
  return (
    <SettingsSection title={t('settings.erase.title')}>
      <SettingsRow
        label={t('settings.erase.label')}
        description={t('settings.erase.description')}
        controlId={id}
      >
        <Button
          id={id}
          variant="outline"
          size="sm"
          className="min-h-11 gap-1 text-destructive hover:text-destructive"
          aria-disabled={erasing.busy}
          onClick={() => void ask()}
        >
          {erasing.busy ? <Spinner /> : <Trash className="size-4" aria-hidden />}
          {t('settings.erase.action')}
        </Button>
      </SettingsRow>

      <ConfirmDialog
        open={dialog !== 'closed'}
        onOpenChange={(open) => {
          if (!open) setDialog('closed');
        }}
        title={t('settings.erase.confirm.title')}
        description={
          holdsAccountNotes
            ? `${description} ${t('settings.erase.confirm.accountNotes')}`
            : description
        }
        confirmLabel={t('settings.erase.confirm.confirm')}
        cancelLabel={t('settings.erase.confirm.cancel')}
        onConfirm={erase}
        body={
          backupFirst !== null && (
            <LabeledCheckbox
              label={t('settings.erase.confirm.backupFirst')}
              checked={backupFirst}
              onToggle={() => setBackupFirst(!backupFirst)}
            />
          )
        }
      />
    </SettingsSection>
  );
}
