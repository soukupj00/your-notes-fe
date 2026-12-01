import { useEffect, useEffectEvent, useRef } from 'react';
import { arrive } from '@/lib/navigation-journey.ts';

/**
 * Focuses the returned element when a navigation mounts the view, so a screen reader announces
 * where the user landed; a cold start leaves focus at the top, where the first Tab reaches the
 * skip link. `returnTarget` may name what a return from the `from` path lands on instead.
 */
export function useFocusAfterNavigation<T extends HTMLElement>(
  returnTarget?: (from: string) => HTMLElement | undefined
) {
  const ref = useRef<T>(null);
  const focus = useEffectEvent((from: string) => {
    const target = returnTarget?.(from);
    target?.focus();
    if (!target || document.activeElement !== target) ref.current?.focus();
  });

  useEffect(() => {
    const from = arrive();
    if (from !== undefined) focus(from);
  }, []);

  return ref;
}
