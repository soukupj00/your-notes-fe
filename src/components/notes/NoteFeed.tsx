import { AnimatePresence, m } from 'motion/react';
import { type RefObject, useMemo } from 'react';
import { NoteCard } from '@/components/cards/NoteCard.tsx';
import { useFocusAfterCardLeaves } from '@/components/notes/useFocusAfterCardLeaves.ts';
import type { ViewMode } from '@/context/viewModeProvider.tsx';
import { useAttachmentsByNote } from '@/hooks/data/useNoteAttachments.ts';
import { useNoteFeedLayout } from '@/hooks/useNoteFeedLayout.ts';
import { useReducedMotion } from '@/hooks/useReducedMotion.ts';
import type { Intent } from '@/lib/intent.ts';
import { PRESENCE_TRANSITION, resolveTransition } from '@/lib/motion.ts';
import type { Note } from '@/models.ts';

type NoteFeedProps = {
  notes: Note[];
  mode: ViewMode;
  label: string;
  onSelect: (id: string, intent?: Intent) => void;
  /** Takes focus when a Card leaves with no Card left to take it. */
  headingRef: RefObject<HTMLElement | null>;
  omitTagId?: string;
};

/**
 * One placement path for Masonry and Stack (DESIGN.md, Layout): only each card's x/y target
 * changes, so DOM order stays reading order through every switch.
 */
export function NoteFeed({ notes, mode, label, onSelect, headingRef, omitTagId }: NoteFeedProps) {
  const ids = useMemo(() => notes.map((note) => note.id), [notes]);
  // One query for the whole wall. Each note keeps its Map identity across refires, so a write
  // to one note does not re-mint every other card's thumbnails.
  const attachmentsByNote = useAttachmentsByNote(ids);
  const reducedMotion = useReducedMotion();
  const { containerRef, layout, ready } = useNoteFeedLayout(mode, ids);
  const layoutTransition = resolveTransition(reducedMotion);
  const presenceTransition = resolveTransition(reducedMotion, PRESENCE_TRANSITION);
  const cardFocusHandlers = useFocusAfterCardLeaves(ids, headingRef);

  return (
    <m.ul
      ref={containerRef}
      // WebKit drops the role from an unstyled list outside `nav`.
      role="list"
      aria-label={label}
      aria-busy={!ready}
      data-layout={mode}
      data-layout-ready={ready || undefined}
      className="relative w-full list-none gap-[var(--feed-gap)] p-0"
      initial={false}
      animate={{ height: layout.height }}
      transition={{ height: layoutTransition }}
      style={{ visibility: ready ? 'visible' : 'hidden' }}
    >
      <AnimatePresence initial={false}>
        {notes.map((note) => {
          const placement = layout.placements[note.id];
          const card = (
            <NoteCard
              note={note}
              attachments={attachmentsByNote.get(note.id)}
              onSelect={onSelect}
              omitTagId={omitTagId}
            />
          );

          // A new card must exist to be measured but must not flash at the origin meanwhile,
          // so it is measured invisibly and gets Motion only once it is placed.
          if (!placement) {
            return (
              <li
                key={note.id}
                data-note-feed-id={note.id}
                {...cardFocusHandlers(note.id)}
                aria-hidden
                className="invisible absolute top-0 left-0"
                style={{ width: layout.itemWidth || '100%' }}
              >
                {card}
              </li>
            );
          }

          return (
            // Position is an animation target, not a static style: a measurement can commit before
            // Motion's snapshot, and a static left/top would jump. Width is static on purpose: a
            // width spring reflows and re-packs every card on every frame.
            <m.li
              key={note.id}
              data-note-feed-id={note.id}
              {...cardFocusHandlers(note.id)}
              initial={{
                x: placement.x,
                y: placement.y,
                opacity: 0,
              }}
              animate={{
                x: placement.x,
                y: placement.y,
                opacity: 1,
              }}
              exit={{ opacity: 0 }}
              transition={{
                x: layoutTransition,
                y: layoutTransition,
                opacity: presenceTransition,
              }}
              className="absolute top-0 left-0"
              style={{ width: layout.itemWidth }}
            >
              {card}
            </m.li>
          );
        })}
      </AnimatePresence>
    </m.ul>
  );
}
