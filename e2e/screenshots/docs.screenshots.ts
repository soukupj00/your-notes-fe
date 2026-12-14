import { readFileSync } from 'node:fs';
import path from 'node:path';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { card, closeNote, skipTour } from '../helpers';
import { demoBackup, LAKE_PHOTO } from './demo-backup';

const OUT = path.resolve(import.meta.dirname, '../../docs/public/screenshots');
const DESKTOP = { width: 1440, height: 780 };
const PHONE = { width: 390, height: 844 };

type Theme = 'light' | 'dark';

async function rasteriseLakePhoto(browser: Browser): Promise<Buffer> {
  const svg = readFileSync(path.join(import.meta.dirname, 'fixtures/lake.svg'), 'utf8');
  // Spelled out, as the test's own `use` would otherwise apply: phone emulation shrinks the page.
  const context = await browser.newContext({
    viewport: LAKE_PHOTO,
    isMobile: false,
    hasTouch: false,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  const png = await page.screenshot();
  await context.close();
  return png;
}

/** Imports the demo Backup on a fresh Device, as a user would from Settings. */
async function importDemoWall(page: Page, lakePhoto: Buffer) {
  await page.goto('/settings/data');
  await page.getByLabel('Import a backup').setInputFiles({
    name: 'yournotes-demo.zip',
    mimeType: 'application/zip',
    buffer: demoBackup(lakePhoto),
  });
  await page
    .getByRole('dialog', { name: 'Import this backup?' })
    .getByRole('button', { name: 'Import' })
    .click();
  await expect(page.getByText('Backup imported.')).toBeVisible();
}

/**
 * A Backup carries a Drawing's scene but its card preview is rendered by Excalidraw on Save, so
 * the Drawing is opened and saved once. The nudge there and back only arms Save.
 */
async function renderDrawingPreview(page: Page) {
  await page.goto('/');
  await card(page, 'Garden plan').getByRole('heading', { name: 'Garden plan' }).click();
  await page.getByRole('button', { name: 'Edit drawing' }).click();
  const canvas = page.locator('canvas.interactive');
  await expect(canvas).toBeVisible();
  await canvas.click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Edit drawing' })).toBeVisible();
  await closeNote(page);
  await expect(card(page, 'Garden plan').locator('svg').first()).toBeVisible();
  // The key presses above earn keyboard hints for the session (ADR 0028); a phone shows none.
  await page.evaluate(`sessionStorage.removeItem('hardware-key-seen')`);
}

async function demoWall(browser: Browser, page: Page, theme: Theme) {
  await skipTour(page);
  await page.addInitScript(`localStorage.setItem('vite-ui-theme', '${theme}');`);
  await importDemoWall(page, await rasteriseLakePhoto(browser));
  await renderDrawingPreview(page);
  // A fresh load drops the import's toast and any hover or focus left by the steps above.
  await page.goto('/');
  await expect(card(page, 'Lake weekend').locator('img')).toBeVisible();
}

/** Fonts and pictures in, the pointer parked where it hovers nothing. */
async function shoot(page: Page, file: string) {
  await page.evaluate('document.fonts.ready');
  await page.waitForFunction(
    'Array.from(document.images).every((image) => image.complete && image.naturalWidth > 0)'
  );
  const viewport = page.viewportSize();
  if (viewport) await page.mouse.move(viewport.width - 1, viewport.height - 1);
  await page.screenshot({ path: path.join(OUT, file), animations: 'disabled' });
}

test.describe('desktop', () => {
  test.use({ viewport: DESKTOP });

  for (const theme of ['light', 'dark'] as const) {
    test(`the wall, ${theme}`, async ({ browser, page }) => {
      await demoWall(browser, page, theme);
      await shoot(page, `notes-grid-${theme}.png`);
    });
  }

  test('the editor on a checklist', async ({ browser, page }) => {
    await demoWall(browser, page, 'light');
    await card(page, 'Groceries').getByRole('heading', { name: 'Groceries' }).click();
    await expect(page.getByRole('dialog').locator('.tiptap')).toBeVisible();
    await shoot(page, 'editor.png');
  });
});

test.describe('phone', () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  test('the wall', async ({ browser, page }) => {
    await demoWall(browser, page, 'light');
    await shoot(page, 'mobile.png');
  });
});
