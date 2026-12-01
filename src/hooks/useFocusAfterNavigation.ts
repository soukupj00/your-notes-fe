import { useEffect, useRef } from 'react';
import { arrive } from '@/lib/navigation-journey.ts';

/**
 * Focuses the returned element when a navigation mounts the view, so a screen reader announces
 * where the user landed; a cold start leaves focus at the top, where the first Tab reaches the
 * skip link.
 */
export function useFocusAfterNavigation<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    if (arrive() !== undefined) ref.current?.focus();
  }, []);

  return ref;
}
