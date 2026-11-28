import { TagPills } from '@/components/tags/TagPills.tsx';
import { TagPopover } from '@/components/tags/TagPopover.tsx';
import { useTagActions } from '@/hooks/data/useTagActions.ts';
import { useTags } from '@/hooks/data/useTags.ts';
import { useTagsForNote } from '@/hooks/data/useTagsForNote.ts';
import { edgeFadeStyle, useEdgeFade } from '@/hooks/useEdgeFade.ts';
import type { NoteDraft } from '@/lib/draft.ts';
import { cn } from '@/lib/utils.ts';
import type { Tag } from '@/models.ts';

type NoteTagsBarProps = {
  draft: NoteDraft;
  className?: string;
  /** The Note's own controls, on the Label trigger's row. */
  children?: React.ReactNode;
};

/**
 * The one place labels are assigned (CLAUDE.md, Tags). A label needs the Note's row, so each act
 * goes through the Draft's `ensureSaved`, the same queue Attachments use.
 */
export function NoteTagsBar({ draft, className, children }: NoteTagsBarProps) {
  const tags = useTags();
  const assigned = useTagsForNote(draft.id);
  const { createTag, addTagToNote, removeTagFromNote } = useTagActions();

  const assignedIds = new Set(assigned.map((tag) => tag.id));
  const [pillsRef, overflow] = useEdgeFade<HTMLDivElement>(assigned.length > 0);

  const toggle = async (tag: Tag) => {
    const id = await draft.ensureSaved();
    if (assignedIds.has(tag.id)) {
      await removeTagFromNote(id, tag.id);
    } else {
      await addTagToNote(id, tag.id);
    }
  };

  const create = async (name: string) => {
    const id = await draft.ensureSaved();
    const tag = await createTag(name);
    await addTagToNote(id, tag.id);
  };

  const remove = async (tag: Tag) => {
    const id = await draft.ensureSaved();
    await removeTagFromNote(id, tag.id);
  };

  return (
    /* The labels scroll on a line of their own, so however many there are the controls keep one row. */
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {assigned.length > 0 && (
        <div
          ref={pillsRef}
          style={edgeFadeStyle(overflow)}
          className="-m-1 coarse:-me-2 overflow-x-auto p-1 coarse:pe-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <TagPills
            tags={assigned}
            onRemove={(tag) => void remove(tag)}
            className="w-max flex-nowrap coarse:gap-2 [&>li]:shrink-0"
          />
        </div>
      )}
      <div className="-ml-2.5 flex flex-wrap items-center gap-2">
        <TagPopover
          tags={tags}
          assignedIds={assignedIds}
          onToggle={(tag) => void toggle(tag)}
          onCreate={(name) => void create(name)}
        />
        {children}
      </div>
    </div>
  );
}
