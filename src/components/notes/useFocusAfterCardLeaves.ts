import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';
import { around, focusFirst, focusIsLost, useFocusAfterLeave } from '@/hooks/useFocusAfterLeave.ts';

const CARD = '[data-note-feed-id]';

/**
 * A Card that leaves the feed while it holds focus, a dialog it opened included, passes focus on
 * once it is removed: to the Card that followed it, else the one before it, else the view's
 * heading, which also catches the feed emptying.
 */
export function useFocusAfterCardLeaves(ids: string[], headingRef: RefObject<HTMLElement | null>) {
  const handOn = useFocusAfterLeave();
  const idsRef = useRef(ids);
  /** Each Card still on its way out, with the Cards that stayed around it, nearest first. */
  const exiting = useRef(new Map<string, string[]>());
  const focusedCard = useRef<{ id: string; card: Element } | null>(null);
  const leaving = useRef<{ id: string; forget: () => void } | null>(null);

  const holdIfLeaving = useCallback(
    (focused: { id: string; card: Element } | null) => {
      const neighbours = focused && exiting.current.get(focused.id);
      if (!focused || !neighbours) return;
      const { id, card } = focused;
      leaving.current?.forget();
      const forget = handOn(card, () => [...openButtons(neighbours), headingRef.current]);
      leaving.current = { id, forget };
    },
    [handOn, headingRef]
  );

  useLayoutEffect(() => {
    // Before this update's leavers join: a Card that left earlier must not pull focus later.
    for (const id of exiting.current.keys()) {
      if (!document.querySelector(`[data-note-feed-id="${CSS.escape(id)}"]`)) {
        exiting.current.delete(id);
      }
    }
    const kept = new Set(ids);
    const before = idsRef.current;
    before.forEach((id, index) => {
      if (!kept.has(id)) exiting.current.set(id, keptAround(before, index, kept));
    });
    for (const id of ids) exiting.current.delete(id);
    if (leaving.current && kept.has(leaving.current.id)) {
      leaving.current.forget();
      leaving.current = null;
    }
    idsRef.current = ids;
    holdIfLeaving(focusedCard.current);
  }, [ids, holdIfLeaving]);

  useLayoutEffect(
    () => () => {
      if (focusedCard.current === null) return;
      queueMicrotask(() => {
        if (focusIsLost()) headingRef.current?.focus();
      });
    },
    [headingRef]
  );

  // Through the React tree, so focus in a dialog the Card opened counts as on the Card.
  const cardFocusHandlers = useCallback(
    (id: string) => ({
      onFocus: (event: React.FocusEvent) => {
        focusedCard.current = { id, card: event.currentTarget };
        holdIfLeaving(focusedCard.current);
      },
      onBlur: () => {
        focusedCard.current = null;
      },
    }),
    [holdIfLeaving]
  );

  return cardFocusHandlers;
}

/** The Cards around `element`'s Card in reading order, nearest first: those after, then before. */
export function cardsAround(element: Element) {
  const card = element.closest(CARD);
  if (!card?.parentElement) return [];
  const cards = [...card.parentElement.children].filter((item) => item.matches(CARD));
  const ids = cards.map((item) => (item as HTMLElement).dataset.noteFeedId ?? '');
  return around(ids, cards.indexOf(card));
}

/** Focuses the first of `ids` whose Card can take focus; an unplaced Card is hidden and cannot. */
export function focusFirstCard(ids: string[], root: ParentNode = document) {
  return focusFirst(openButtons(ids, root));
}

function openButtons(ids: string[], root: ParentNode = document) {
  return ids.map((id) =>
    root.querySelector<HTMLElement>(
      `[data-note-feed-id="${CSS.escape(id)}"] [data-slot="note-card-open"]`
    )
  );
}

function keptAround(ids: string[], index: number, kept: Set<string>) {
  return around(ids, index).filter((id) => kept.has(id));
}
