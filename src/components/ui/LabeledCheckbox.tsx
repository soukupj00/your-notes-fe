import { Check } from 'lucide-react';
import { cn } from '@/lib/utils.ts';

/**
 * A native checkbox inside its label, so the whole row is one hit target. Not Radix's:
 * that renders a `<button>`, which a `<label>` cannot activate natively.
 */
export function LabeledCheckbox({
  label,
  checked,
  onToggle,
  className,
  labelClassName,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
  className?: string;
  /** A one-line row wants `truncate`, but a sentence must wrap, so it is not a default. */
  labelClassName?: string;
}) {
  return (
    <label
      className={cn('flex coarse:min-h-11 cursor-pointer items-center gap-2 text-sm', className)}
    >
      <input type="checkbox" checked={checked} onChange={onToggle} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center rounded-sm border border-input',
          'peer-focus-visible:focus-outline',
          checked && 'border-primary bg-primary text-primary-foreground'
        )}
      >
        {checked && <Check className="size-3.5" />}
      </span>
      <span className={labelClassName}>{label}</span>
    </label>
  );
}
