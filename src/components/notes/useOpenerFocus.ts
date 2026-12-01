import { type RefObject, useCallback, useLayoutEffect, useRef } from 'react';
import { cardsAround, focusFirstCard } from '@/components/notes/useFocusAfterCardLeaves.ts';

/**
 * Holds focus off the page while a Note's dialog, or the loading fallback, hides it, and hands
 * focus back to the opener on close. Radix hides the page before it moves focus in, and Chrome
 * ignores an aria-hidden set over focus for the rest of the page load. An opener that has left
 * since, such as an archived Note's Card, hands it to a Card that was beside it, else `headingRef`.
 */
export function useOpenerFocus(open: boolean, headingRef: RefObject<HTMLElement | null>) {
  const openerRef = useRef<HTMLElement | null>(null);
  const neighboursRef = useRef<string[]>([]);
  const openRef = useRef(open);

  useLayoutEffect(() => {
    openRef.current = open;
    if (!open) return;
    openerRef.current = null;
    if (inNoteDialog(document.activeElement)) return;
    const holdOff = (element: EventTarget | null) => {
      if (!(element instanceof HTMLElement) || element === document.body) return;
      openerRef.current = element;
      neighboursRef.current = cardsAround(element);
      element.blur();
    };
    // A menu that opened the Note hands focus back to its trigger a task after it closes.
    const onFocusIn = (event: FocusEvent) => {
      if (inNoteDialog(event.target)) document.removeEventListener('focusin', onFocusIn);
      else holdOff(event.target);
    };
    holdOff(document.activeElement);
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, [open]);

  // The loading fallback also "closes" as the editor replaces it, with the Note still open.
  return useCallback(() => {
    const opener = openerRef.current;
    if (openRef.current || !opener) return;
    if (opener.isConnected) opener.focus({ preventScroll: true });
    else if (!focusFirstCard(neighboursRef.current)) headingRef.current?.focus();
  }, [headingRef]);
}

/** Not `role=dialog`: the dial's menu is one, and it holds focus as the Note opens. */
function inNoteDialog(target: EventTarget | null) {
  return target instanceof Element && target.closest('[data-slot=dialog-content]') !== null;
}
