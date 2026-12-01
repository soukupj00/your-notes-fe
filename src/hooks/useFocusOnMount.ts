import { useEffect, useRef } from 'react';

/**
 * Focuses the returned element on mount, the cold start included: the crash screen's heading, whose
 * focus is its announcement. A view's heading takes `useFocusAfterNavigation` instead.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return ref;
}
