import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PairingLinkButton } from '@/components/account/PairingLinkButton.tsx';
import { Button } from '@/components/ui/button.tsx';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog.tsx';
import { useAccount } from '@/context/AccountProvider.tsx';
import type { Device } from '@/data/Remote.ts';
import { useAction } from '@/hooks/useAction.ts';
import { formatDate, MEDIUM_DATE_TIME } from '@/lib/format.ts';
import { SettingsRow, SettingsSection } from './SettingsSection.tsx';
import { useAccountList } from './useAccountList.ts';
import { useFocusAfterRowLeaves } from './useFocusAfterRowLeaves.ts';

/**
 * Removing a Device signs it out and changes nothing else (backend `docs/setup.md`
 * section 6). This Device signs out from the Account section instead.
 */
export function DevicesSection() {
  const { t, i18n } = useTranslation();
  const { session, service } = useAccount();
  const { items: devices, reload } = useAccountList((account) => account.devices());
  const [removing, setRemoving] = useState<Device | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const addDevice = useRef<HTMLButtonElement>(null);
  const { section, leave } = useFocusAfterRowLeaves(addDevice);
  const { busy, run } = useAction();

  if (!session || !service) return null;

  // The reload is part of the act, so `busy` holds the row until it is gone, not just until the
  // server answers; it runs after a failure too, since a 404 means another Device removed it.
  const remove = (device: Device, stay: () => void) =>
    run(
      async () => {
        try {
          await service.revokeDevice(device.id);
        } finally {
          const listed = await reload();
          if (!listed || listed.some((d) => d.id === device.id)) stay();
        }
      },
      { success: 'account.devices.removed' }
    );

  return (
    <SettingsSection ref={section} title={t('account.devices.title')}>
      {devices.map((device) => (
        <SettingsRow
          key={device.id}
          label={device.name}
          description={
            device.current
              ? t('account.devices.current')
              : t('account.devices.lastSeen', {
                  date: formatDate(device.lastSeenAt, i18n.language, MEDIUM_DATE_TIME),
                })
          }
        >
          {!device.current && (
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              data-row-action
              aria-disabled={busy}
              onClick={(event) => {
                opener.current = event.currentTarget;
                setRemoving(device);
              }}
              aria-label={t('account.devices.removeNamed', { name: device.name })}
            >
              {t('account.devices.remove')}
            </Button>
          )}
        </SettingsRow>
      ))}
      <PairingLinkButton ref={addDevice} kind="device" label={t('account.devices.add')} />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={t('account.devices.removeTitle', { name: removing?.name ?? '' })}
        description={t('account.devices.removeDescription')}
        confirmLabel={t('account.devices.remove')}
        cancelLabel={t('account.cancel')}
        onConfirm={() => {
          if (!removing || !opener.current) return;
          void remove(removing, leave(opener.current));
        }}
        onCloseAutoFocus={(event) => {
          // One dialog serves every row, so it has no trigger for Radix to hand focus back to;
          // a row gone meanwhile has handed focus on already.
          if (!opener.current?.isConnected) return;
          event.preventDefault();
          opener.current.focus();
        }}
      />
    </SettingsSection>
  );
}
