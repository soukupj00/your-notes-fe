import { CloudCheck, CloudOff, CloudUpload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { IconTooltip } from '@/components/ui/tooltip.tsx';
import type { SaveStatus } from './saveStatus.ts';
import { SAVED_FLASH_MS } from './useSaveStatus.ts';

const FADE_MS = 300;

const CLOUDS = {
  syncing: { Icon: CloudUpload, label: 'notes.saveStatus.syncing' },
  synced: { Icon: CloudCheck, label: 'notes.saveStatus.synced' },
  waiting: { Icon: CloudOff, label: 'notes.saveStatus.waiting' },
} as const;

/**
 * Decoration only: the dialog's one live region speaks. Without sync it is a word, not a tick:
 * beside the close X a bare tick read as "confirm", as if the X would discard.
 */
export function SaveStatusIcon({ status }: { status: SaveStatus }) {
  const { t } = useTranslation();
  if (status === 'none') return null;
  if (status === 'local') {
    return (
      <IconTooltip label={t('notes.saveStatus.savedHint')}>
        <span
          data-testid="save-status"
          aria-hidden
          className="fade-out animate-out fill-mode-forwards text-muted-foreground text-xs"
          // The fade ends as the status goes; Reduce animations leaves the word still, then gone.
          style={{
            animationDelay: `${SAVED_FLASH_MS - FADE_MS}ms`,
            animationDuration: `${FADE_MS}ms`,
          }}
        >
          {t('notes.saveStatus.saved')}
        </span>
      </IconTooltip>
    );
  }
  const { Icon, label } = CLOUDS[status];
  return (
    <IconTooltip label={t(label)}>
      <span data-testid="save-status" className="flex">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </span>
    </IconTooltip>
  );
}
