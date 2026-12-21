import { Pin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LifecycleButtons } from '@/components/cards/LifecycleButtons.tsx';
import { NoteColorButton } from '@/components/color-picker/NoteColorButton.tsx';
import { ShareButton } from '@/components/notes/ShareButton.tsx';
import { ReminderButton } from '@/components/reminders/ReminderButton.tsx';
import { NoteLabelTrigger } from '@/components/tags/NoteLabelTrigger.tsx';
import type { NoteLabels } from '@/components/tags/useNoteLabels.ts';
import { IconTooltip } from '@/components/ui/tooltip.tsx';
import { edgeFadeStyle, useEdgeFade } from '@/hooks/useEdgeFade.ts';
import { useReducedMotion } from '@/hooks/useReducedMotion.ts';
import type { NoteDraft } from '@/lib/draft.ts';
import { noteControlButton } from '@/lib/note-controls.ts';
import type { Reminder } from '@/lib/reminder.ts';
import { cn } from '@/lib/utils.ts';
import type { NoteState } from '@/models.ts';

interface NoteEditorBarProps {
  /** The open Note; shares earn its row through it when they need one. */
  draft: NoteDraft;
  labels: NoteLabels;
  color?: string;
  pinned: boolean;
  state: NoteState;
  onColorChange: (color?: string) => void;
  onPinToggle: () => void;
  /** Each leaves the Note: the editor closes and the move toasts its undo. */
  onArchive: () => void;
  onRestore: () => void;
  onTrash: () => void;
  reminder?: Reminder;
  /** Hands the Reminder to the calendar and saves it; false when the user backed out. */
  onReminderSet: (next: Reminder) => Promise<boolean>;
  onReminderClear: () => void;
}

/**
 * The open Note's controls, one row that never wraps: on a phone it is pinned above the keyboard,
 * and a second line would take the Note's height. Too narrow for it, the row scrolls sideways.
 */
export function NoteEditorBar({
  draft,
  labels,
  color,
  pinned,
  state,
  onColorChange,
  onPinToggle,
  onArchive,
  onRestore,
  onTrash,
  reminder,
  onReminderSet,
  onReminderClear,
}: NoteEditorBarProps) {
  const { t } = useTranslation();
  const barButton = noteControlButton(useReducedMotion());
  // Pinning means nothing outside the Active state, and the server shows nobody a trashed Note.
  const pinnable = state === 'active';
  const shareable = state !== 'trashed';
  const [rowRef, overflow] = useEdgeFade<HTMLDivElement>(true);

  return (
    <div
      ref={rowRef}
      data-slot="note-editor-bar"
      style={edgeFadeStyle(overflow)}
      className="-my-1 -mr-1 -ml-3.5 flex items-center gap-0.5 overflow-x-auto p-1 [scrollbar-width:none] sm:gap-2 [&::-webkit-scrollbar]:hidden"
    >
      <NoteLabelTrigger labels={labels} className={barButton} />
      <div className="flex shrink-0 items-center gap-0.5 sm:ml-auto">
        {shareable && <ShareButton draft={draft} className={barButton} />}

        <ReminderButton
          reminder={reminder}
          onSet={onReminderSet}
          onClear={onReminderClear}
          className={barButton}
        />

        <NoteColorButton value={color} onChange={onColorChange} className={barButton} />

        {pinnable && (
          <IconTooltip label={t(pinned ? 'notes.unpin' : 'notes.pin')}>
            <button
              type="button"
              // A toggle keeps one name and `aria-pressed` says the state; the tooltip
              // names the next act, for sight only.
              aria-label={t('notes.pin')}
              aria-pressed={pinned}
              onClick={onPinToggle}
              className={cn(
                barButton,
                // Pinned is chrome, so it takes the accent, like the card's pin.
                pinned &&
                  'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground'
              )}
            >
              <Pin className={cn('size-4', pinned && 'fill-current')} aria-hidden />
            </button>
          </IconTooltip>
        )}

        <LifecycleButtons
          state={state}
          onArchive={onArchive}
          onRestore={onRestore}
          onTrash={onTrash}
          className={barButton}
        />
      </div>
    </div>
  );
}
