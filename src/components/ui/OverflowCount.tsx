import { cn } from '@/lib/utils';

/** The one `+N` chip for labels and attachments alike (DESIGN.md → Chips). */
export function OverflowCount({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        'rounded-full bg-note-chip px-2.5 py-1 text-label text-note-on-chip tabular-nums',
        className
      )}
    >
      +{count}
    </span>
  );
}
