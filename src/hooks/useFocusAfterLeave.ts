import { useCallback, useEffect, useRef } from 'react';

type Candidates = () => Iterable<HTMLElement | null | undefined>;

interface Leaving {
  item: Element;
  candidates: Candidates;
  /** A dialog still fading out with focus inside; the hand-on waits until it has gone. */
  dialog?: Element;
}

/**
 * An item that leaves while it holds focus hands it to the first candidate that takes it: its
 * neighbours, then a fallback. Chrome drops focus to `body` with the item. Acts once the item has
 * gone, and only if focus fell to `body`, so focus the user has moved meanwhile stays.
 */
export function useFocusAfterLeave() {
  const leaving = useRef<Leaving | null>(null);
  const observer = useRef<MutationObserver | null>(null);

  const stopWatching = useCallback(() => {
    observer.current?.disconnect();
    observer.current = null;
  }, []);

  const settle = useCallback(() => {
    const left = leaving.current;
    if (!left || left.item.isConnected || (left.dialog && isClosing(left.dialog))) return;
    left.dialog = closingDialogHolding(document.activeElement);
    if (left.dialog) return;
    leaving.current = null;
    stopWatching();
    if (focusIsLost()) focusFirst(left.candidates());
  }, [stopWatching]);

  useEffect(() => stopWatching, [stopWatching]);

  /**
   * Called as `item` starts to leave; `candidates` is read once it has gone, nearest first. The
   * act returned forgets it, for a leave that failed.
   */
  return useCallback(
    (item: Element, candidates: Candidates) => {
      const left: Leaving = { item, candidates };
      leaving.current = left;
      if (!observer.current) {
        observer.current = new MutationObserver(settle);
        observer.current.observe(document.body, {
          childList: true,
          subtree: true,
          attributeFilter: ['data-state'],
        });
      }
      settle();
      return () => {
        if (leaving.current !== left) return;
        leaving.current = null;
        stopWatching();
      };
    },
    [settle, stopWatching]
  );
}

/** The items around `index`, nearest first: those after it, then those before it. */
export function around<T>(items: readonly T[], index: number): T[] {
  return [...items.slice(index + 1), ...items.slice(0, Math.max(index, 0)).reverse()];
}

/** Focuses the first candidate that takes focus; a hidden or detached one does not. */
export function focusFirst(candidates: Iterable<HTMLElement | null | undefined>) {
  for (const candidate of candidates) {
    candidate?.focus();
    if (candidate && document.activeElement === candidate) return true;
  }
  return false;
}

export function focusIsLost() {
  return !document.activeElement || document.activeElement === document.body;
}

function closingDialogHolding(element: Element | null) {
  return element?.closest('[role="dialog"][data-state="closed"]') ?? undefined;
}

/** Still on the page and fading out; one dialog serving many rows can open again meanwhile. */
function isClosing(dialog: Element) {
  return dialog.isConnected && dialog.getAttribute('data-state') === 'closed';
}
