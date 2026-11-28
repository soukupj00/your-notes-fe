import i18next, { type i18n } from 'i18next';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { holdDocumentLanguage } from './document-language.ts';

let app: i18n;
let release: () => void;

beforeEach(async () => {
  document.documentElement.lang = 'en';
  app = i18next.createInstance();
  release = holdDocumentLanguage(app);
  await app.init({
    lng: 'en',
    fallbackLng: 'en',
    supportedLngs: ['en', 'cs'],
    resources: { en: { translation: { hi: 'Hi' } }, cs: { translation: { hi: 'Ahoj' } } },
  });
});

afterEach(() => release());

const observed = () => new Promise((resolve) => setTimeout(resolve));

describe('the page language', () => {
  it('follows the app language', async () => {
    await app.changeLanguage('cs');
    expect(document.documentElement.lang).toBe('cs');

    await app.changeLanguage('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('is the supported language a regional one resolves to', async () => {
    await app.changeLanguage('cs-CZ');
    expect(document.documentElement.lang).toBe('cs');
  });

  // Excalidraw writes the document's `lang` when a Drawing mounts and never restores it.
  it('comes back when something else rewrites it', async () => {
    await app.changeLanguage('cs');

    document.documentElement.lang = 'en';
    await observed();

    expect(document.documentElement.lang).toBe('cs');
  });
});
