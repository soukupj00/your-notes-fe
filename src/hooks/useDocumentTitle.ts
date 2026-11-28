import { useEffect } from 'react';

const APP_NAME = 'YourNotes';

/** The page's own name goes first, so tabs, the window switcher and history tell pages apart. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} - ${APP_NAME}` : APP_NAME;
    // A screen with no title of its own (not found, loading) must not keep the last page's.
    return () => {
      document.title = APP_NAME;
    };
  }, [title]);
}
