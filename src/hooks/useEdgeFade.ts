import type React from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Which ends of the scrolling row have content hidden past them. */
export interface Overflow {
  start: boolean;
  end: boolean;
}

const NO_OVERFLOW: Overflow = { start: false, end: false };

/**
 * Fade only an edge that is actually hiding items: a permanent fade would dim the
 * ends of a row that fits and imply content that is not there.
 */
export function useEdgeFade<T extends HTMLElement>(
  active: boolean
): [React.RefObject<T | null>, Overflow] {
  const ref = useRef<T>(null);
  const [overflow, setOverflow] = useState<Overflow>(NO_OVERFLOW);

  const measure = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    const start = node.scrollLeft > 1;
    const end = max > 1 && node.scrollLeft < max - 1;
    setOverflow((last) => (last.start === start && last.end === end ? last : { start, end }));
  }, []);

  // The row's items are its owner's children, and a resize of the row cannot see one added
  // (a label, a stamped Layout): measured after every render, before it paints.
  useLayoutEffect(() => {
    if (active) measure();
  });

  useEffect(() => {
    const node = ref.current;
    if (!active || !node) return;
    measure();
    node.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      node.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [active, measure]);

  // Derived, not reset in the effect: an inactive row never fades, and clearing it
  // in the effect would be a cascading render.
  return [ref, active ? overflow : NO_OVERFLOW];
}

export function edgeFadeStyle({ start, end }: Overflow): React.CSSProperties | undefined {
  if (!start && !end) return undefined;
  const stops = [
    start ? 'transparent 0, black 1.5rem' : 'black 0',
    end ? 'black calc(100% - 1.5rem), transparent 100%' : 'black 100%',
  ].join(', ');
  const mask = `linear-gradient(to right, ${stops})`;
  return { maskImage: mask, WebkitMaskImage: mask };
}
