import { useDocumentTitle } from '@/hooks/useDocumentTitle.ts';
import { useFocusAfterNavigation } from '@/hooks/useFocusAfterNavigation.ts';

/**
 * A page's `h1`, its focus target on arrival and its document title. Below `sm:` the topbar carries
 * the title, but the heading stays in the DOM: a title in the bar would move focus above
 * `#main-content` and strand the skip link.
 */
export function PageHeading({
  children,
  returnTarget,
}: {
  children: string;
  returnTarget?: (from: string) => HTMLElement | undefined;
}) {
  const ref = useFocusAfterNavigation<HTMLHeadingElement>(returnTarget);
  useDocumentTitle(children);
  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className="sr-only sm:not-sr-only sm:mb-6 sm:font-semibold sm:text-2xl sm:focus-visible:outline-none"
    >
      {children}
    </h1>
  );
}
