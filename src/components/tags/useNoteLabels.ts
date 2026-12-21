import { useLayoutEffect, useRef } from 'react';
import { useTagActions } from '@/hooks/data/useTagActions.ts';
import { useTagsForNote } from '@/hooks/data/useTagsForNote.ts';
import type { NoteDraft } from '@/lib/draft.ts';
import type { Tag } from '@/models.ts';

export type NoteLabels = ReturnType<typeof useNoteLabels>;

/**
 * The open Note's labels, read once for its pills and its Label trigger. A label needs the Note's
 * row, so each act goes through the Draft's `ensureSaved`, the same queue Attachments use.
 */
export function useNoteLabels(draft: NoteDraft) {
  const assigned = useTagsForNote(draft.id);
  const { createTag, addTagToNote, removeTagFromNote } = useTagActions();
  const pillsRef = useRef<HTMLDivElement>(null);
  const revealRef = useRef<string | null>(null);
  const assignedIds = new Set(assigned.map((tag) => tag.id));

  const add = async (tagId: string) => {
    const id = await draft.ensureSaved();
    revealRef.current = tagId;
    await addTagToNote(id, tagId);
  };

  const toggle = async (tag: Tag) => {
    if (!assignedIds.has(tag.id)) return add(tag.id);
    await removeTagFromNote(await draft.ensureSaved(), tag.id);
  };

  const create = async (name: string) => add((await createTag(name)).id);

  const remove = async (tag: Tag) => {
    await removeTagFromNote(await draft.ensureSaved(), tag.id);
  };

  // On a phone the pills sit at the Body's end while the trigger is pinned, so a label picked
  // there is shown; one a Sync adds is not, as it was never asked for here.
  useLayoutEffect(() => {
    if (!assigned.some((tag) => tag.id === revealRef.current)) return;
    revealRef.current = null;
    pillsRef.current?.scrollIntoView({ block: 'nearest' });
  }, [assigned]);

  return { assigned, assignedIds, toggle, create, remove, pillsRef };
}
