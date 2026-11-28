import type { i18n } from 'i18next';

/**
 * Keeps `<html lang>` on the app's language, so a screen reader reads the page in its voice.
 * Held, not only set: Excalidraw writes it when a Drawing mounts and never restores it.
 */
export function holdDocumentLanguage(app: i18n): () => void {
  const root = document.documentElement;
  const hold = () => {
    const lang = app.resolvedLanguage;
    if (lang && root.lang !== lang) root.lang = lang;
  };
  app.on('languageChanged', hold);
  const observer = new MutationObserver(hold);
  observer.observe(root, { attributeFilter: ['lang'] });
  return () => {
    app.off('languageChanged', hold);
    observer.disconnect();
  };
}
