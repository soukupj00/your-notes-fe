import { TagPills } from '@/components/tags/TagPills.tsx';
import type { NoteLabels } from '@/components/tags/useNoteLabels.ts';
import { edgeFadeStyle, useEdgeFade } from '@/hooks/useEdgeFade.ts';

/**
 * The Note's labels on a line of their own that scrolls sideways, so however many there are the
 * controls keep one row. Apart from the controls because a phone pins those and not these.
 */
export function NoteTagPills({ labels }: { labels: NoteLabels }) {
  const { assigned, remove, pillsRef } = labels;
  const [fadeRef, overflow] = useEdgeFade<HTMLDivElement>(assigned.length > 0);

  if (assigned.length === 0) return null;
  return (
    <div
      ref={(node) => {
        fadeRef.current = node;
        pillsRef.current = node;
      }}
      data-slot="note-tag-pills"
      style={edgeFadeStyle(overflow)}
      className="-m-1 coarse:-me-2 overflow-x-auto p-1 coarse:pe-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <TagPills
        tags={assigned}
        onRemove={(tag) => void remove(tag)}
        className="w-max flex-nowrap coarse:gap-2 [&>li]:shrink-0"
      />
    </div>
  );
}
