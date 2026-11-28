import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const CARD = '[data-note-feed-id]';

/**
 * A Card that leaves the feed while it holds focus, a dialog it opened included, passes focus on
 * once it is removed: to the Card that followed it, else the one before it, else the view's
 * heading, which also catches the feed emptying. Focus found anywhere but `body` is left alone.
 */
export function useFocusAfterLeave(
  listRef: RefObject<HTMLElement | null>,
  ids: string[],
  headingRef: RefObject<HTMLElement | null>
) {
  const idsRef = useRef(ids);
  /** Each Card still on its way out, with the Cards that stayed around it, nearest first. */
  const exiting = useRef(new Map<string, string[]>());
  const focusedCard = useRef<string | null>(null);
  const leaving = useRef<string | null>(null);

  const holdIfLeaving = useCallback((id: string | null) => {
    if (id !== null && exiting.current.has(id)) leaving.current = id;
  }, []);

  useLayoutEffect(() => {
    const kept = new Set(ids);
    const before = idsRef.current;
    before.forEach((id, index) => {
      if (!kept.has(id)) exiting.current.set(id, around(before, index, kept));
    });
    for (const id of ids) exiting.current.delete(id);
    if (leaving.current !== null && kept.has(leaving.current)) leaving.current = null;
    idsRef.current = ids;
    holdIfLeaving(focusedCard.current);
  }, [ids, holdIfLeaving]);

  // A Card's exit ends before React removes it, so the removal itself is watched.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new MutationObserver((records) => {
      for (const id of removedCards(records)) {
        const neighbours = exiting.current.get(id) ?? [];
        exiting.current.delete(id);
        if (id !== leaving.current) continue;
        leaving.current = null;
        if (focusIsLost() && !focusFirstCard(neighbours, list)) headingRef.current?.focus();
      }
    });
    observer.observe(list, { childList: true });
    return () => observer.disconnect();
  }, [listRef, headingRef]);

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
      onFocus: () => {
        focusedCard.current = id;
        holdIfLeaving(id);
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
  const index = cards.indexOf(card);
  return around(ids, index, new Set(ids.filter((_, i) => i !== index)));
}

/** Focuses the first of `ids` whose Card can take focus; an unplaced Card is hidden and cannot. */
export function focusFirstCard(ids: string[], root: ParentNode = document) {
  for (const id of ids) {
    const open = root.querySelector<HTMLElement>(
      `[data-note-feed-id="${CSS.escape(id)}"] [data-slot="note-card-open"]`
    );
    open?.focus();
    if (open && document.activeElement === open) return true;
  }
  return false;
}

function around(ids: string[], index: number, kept: Set<string>) {
  const after = ids.slice(index + 1);
  const before = ids.slice(0, index).reverse();
  return [...after, ...before].filter((id) => kept.has(id));
}

/** A Card React only moved shows up as removed too, so only the detached count. */
function removedCards(records: MutationRecord[]) {
  return records
    .flatMap((record) => [...record.removedNodes])
    .filter((node): node is HTMLElement => node instanceof HTMLElement && !node.isConnected)
    .flatMap((node) => node.dataset.noteFeedId ?? []);
}

function focusIsLost() {
  return !document.activeElement || document.activeElement === document.body;
}
