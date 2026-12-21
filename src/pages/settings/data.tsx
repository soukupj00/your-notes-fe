import { useTranslation } from 'react-i18next';
import { BackupSection } from '@/components/settings/BackupSection.tsx';
import { EraseAllDataSection } from '@/components/settings/EraseAllDataSection.tsx';
import { StorageSection, SyncSection } from '@/components/settings/SyncSection.tsx';
import { useAccount } from '@/context/AccountProvider.tsx';
import { useAttachedAccount } from '@/hooks/data/useEraseDevice.ts';
import { SettingsFrame } from './SettingsFrame.tsx';

export default function DataSettingsPage() {
  const { t } = useTranslation();
  const { status } = useAccount();
  const local = status === 'unavailable' || status === 'signed-out';
  const attached = useAttachedAccount(status);

  return (
    <SettingsFrame
      titleKey={status === 'signed-in' ? 'settings.pages.dataSync' : 'settings.pages.dataLocal'}
    >
      <SyncSection />
      <StorageSection />
      <BackupSection />
      {local && attached === null && (
        <p className="-mt-4 mb-8 px-1 text-muted-foreground text-xs">
          {t('settings.backup.localFootnote')}
        </p>
      )}
      <EraseAllDataSection holdsAccountNotes={Boolean(attached)} />
    </SettingsFrame>
  );
}
