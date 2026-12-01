import { type RefObject, useCallback, useRef } from 'react';
import { around, useFocusAfterLeave } from '@/hooks/useFocusAfterLeave.ts';

/**
 * A row's `data-row-action` button that leaves with its row hands focus to the same button of a
 * row beside it, else `fallback`. By element, not id: the reload after a Remove can drop others.
 */
export function useFocusAfterRowLeaves(fallback: RefObject<HTMLElement | null>) {
  const section = useRef<HTMLElement>(null);
  const handOn = useFocusAfterLeave();

  const leave = useCallback(
    (button: HTMLElement) => {
      const buttons = [
        ...(section.current?.querySelectorAll<HTMLElement>('[data-row-action]') ?? []),
      ];
      const neighbours = around(buttons, buttons.indexOf(button));
      return handOn(button, () => [...neighbours, fallback.current]);
    },
    [handOn, fallback]
  );

  return { section, leave };
}
