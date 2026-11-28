import { Bell } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ReminderTimeField } from '@/components/reminders/ReminderTimeField.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.tsx';
import { IconTooltip } from '@/components/ui/tooltip.tsx';
import { isReminderPast, type Reminder, reminderName, toLocalInput } from '@/lib/reminder.ts';
import { cn } from '@/lib/utils.ts';
import { REMINDER_REPEATS, type ReminderRepeat } from '@/models.ts';

type ReminderButtonProps = {
  reminder?: Reminder;
  /** Resolves true when the Reminder was handed off and saved; false leaves the popover open. */
  onSet: (next: Reminder) => Promise<boolean>;
  onClear: () => void;
  className?: string;
};

// Opaque, not transparent: Chrome draws a select's option list on white behind a transparent one.
const FIELD =
  'h-9 w-full rounded-control border border-input bg-popover px-2 text-base coarse:min-h-11 md:text-sm';

const today = () => toLocalInput(new Date()).slice(0, 10);

/**
 * One primary action that both saves and hands off (ADR 0021): a Reminder the calendar was
 * never offered would promise an alarm nothing sounds. Native inputs, no picker library.
 */
export function ReminderButton({ reminder, onSet, onClear, className }: ReminderButtonProps) {
  const { t, i18n } = useTranslation();
  const name = reminder ? reminderName(reminder, t, i18n.language) : t('reminders.button');
  const dateId = useId();
  const repeatId = useId();
  const pastId = useId();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [repeat, setRepeat] = useState<ReminderRepeat | 'none'>('none');
  const [busy, setBusy] = useState(false);

  const handleOpenChange = (next: boolean) => {
    // Re-seed from the stored Reminder on every open, so an abandoned edit
    // does not come back as if it had been saved.
    if (next) {
      const [storedDate, storedTime = ''] = reminder?.remindAt.split('T') ?? [today()];
      const [storedHour = '', storedMinute = ''] = storedTime ? storedTime.split(':') : [];
      setDate(storedDate);
      setHour(storedHour);
      setMinute(storedMinute);
      setRepeat(reminder?.repeat ?? 'none');
    }
    setOpen(next);
  };

  const when = date && hour && minute ? `${date}T${hour}:${minute}` : '';
  const next: Reminder = { remindAt: when, repeat: repeat === 'none' ? undefined : repeat };
  const past = when !== '' && isReminderPast(next);

  const submit = async () => {
    setBusy(true);
    try {
      const saved = await onSet(next);
      if (saved) setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    // `modal` for the same reason as TagPopover: inside the editor's Dialog a
    // non-modal popover is outside react-remove-scroll's shard.
    <Popover modal open={open} onOpenChange={handleOpenChange}>
      <IconTooltip label={name}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={name}
            className={cn(
              className,
              reminder &&
                'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground'
            )}
          >
            <Bell className={cn('size-4', reminder && 'fill-current')} aria-hidden />
          </button>
        </PopoverTrigger>
      </IconTooltip>
      <PopoverContent align="end" data-testid="reminder-popover" className="w-80 space-y-3 p-3">
        {/* Two fields, not one datetime-local: Firefox reports that as empty until both halves
            are picked, so a new Reminder could not start on today. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <div className="space-y-1">
            <label htmlFor={dateId} className="block text-muted-foreground text-xs">
              {t('reminders.date')}
            </label>
            <input
              id={dateId}
              type="date"
              value={date}
              min={today()}
              aria-describedby={past ? pastId : undefined}
              onChange={(e) => setDate(e.target.value)}
              className={FIELD}
            />
          </div>
          <ReminderTimeField
            hour={hour}
            minute={minute}
            onChange={(nextHour, nextMinute) => {
              setHour(nextHour);
              setMinute(nextMinute);
            }}
            describedBy={past ? pastId : undefined}
            className={FIELD}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={repeatId} className="block text-muted-foreground text-xs">
            {t('reminders.repeat')}
          </label>
          <select
            id={repeatId}
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as ReminderRepeat | 'none')}
            className={FIELD}
          >
            <option value="none">{t('reminders.repeats.none')}</option>
            {REMINDER_REPEATS.map((value) => (
              <option key={value} value={value}>
                {t(`reminders.repeats.${value}`)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="text-muted-foreground text-xs">{t('reminders.oneWay')}</p>
          {/* Mounted with the popover, so an edit into the past is announced. A stored past time
              is already shown on open, where the focused date field reads it as its description. */}
          <div role="status">
            {past && (
              <p id={pastId} className="mt-3 text-destructive text-xs">
                {t('reminders.past')}
              </p>
            )}
          </div>
        </div>

        {/* Stacked, not side by side (CLAUDE.md, Reminders). The primary keeps its whole sentence:
            it is the only place the user learns a Reminder goes to their calendar. */}
        <div className="flex flex-col gap-1">
          <Button
            type="button"
            size="sm"
            className="w-full"
            disabled={!when || past}
            aria-disabled={busy}
            onClick={() => void submit()}
          >
            {t(reminder ? 'reminders.updateCalendar' : 'reminders.addToCalendar')}
          </Button>
          {reminder && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onClear();
                setOpen(false);
              }}
            >
              {t('reminders.clear')}
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
