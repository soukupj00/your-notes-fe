import { type RefObject, useCallback, useEffect, useRef } from 'react';

const ROW_ACTION = '[data-row-action]';

/**
 * A row's `data-row-action` button that leaves with its row hands focus to the same button of the
 * row now in its place, else of the row before, else `fallback`; Chrome drops it to `body`. Found
 * by place, not id: the reload after a Remove can change the other rows too.
 */
export function useFocusAfterRowLeaves(fallback: RefObject<HTMLElement | null>) {
  const section = useRef<HTMLElement>(null);
  const leaving = useRef<{ button: HTMLElement; index: number } | null>(null);

  const leave = useCallback((button: HTMLElement) => {
    leaving.current = { button, index: rowActions(section.current).indexOf(button) };
  }, []);

  const handOn = useCallback(() => {
    const left = leaving.current;
    if (!left || left.button.isConnected) return false;
    leaving.current = null;
    const buttons = rowActions(section.current);
    (buttons[left.index] ?? buttons[left.index - 1] ?? fallback.current)?.focus();
    return true;
  }, [fallback]);

  // After every render, since the row leaves in one; focus still in a dialog fading out is handed
  // on by that dialog's close instead.
  useEffect(() => {
    const left = leaving.current;
    if (!left || left.button.isConnected || focusIsInClosingDialog()) return;
    if (focusIsLost()) handOn();
    else leaving.current = null;
  });

  /** For a confirm dialog's `onCloseAutoFocus`, in case the row left before the dialog closed. */
  const onCloseAutoFocus = useCallback(
    (event: Event) => {
      if (handOn()) event.preventDefault();
    },
    [handOn]
  );

  return { section, leave, onCloseAutoFocus };
}

function rowActions(root: HTMLElement | null) {
  return root ? [...root.querySelectorAll<HTMLElement>(ROW_ACTION)] : [];
}

function focusIsLost() {
  return !document.activeElement || document.activeElement === document.body;
}

function focusIsInClosingDialog() {
  return document.activeElement?.closest('[role="dialog"][data-state="closed"]') != null;
}
