import { expect, type Page, test } from '@playwright/test';
import { card, newTextNote, skipTour } from './helpers';

async function withoutSavePicker(page: Page) {
  await skipTour(page);
  // Without the picker the export is a plain download, which Playwright can catch.
  await page.addInitScript('delete window.showSaveFilePicker;');
}

test.beforeEach(({ page }) => withoutSavePicker(page));

test('importing a backup adds its notes and keeps the ones written since', async ({ page }) => {
  await page.goto('/');
  await newTextNote(page, 'In the backup');

  await page.goto('/settings/data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = await (await download).path();

  await page.goto('/');
  await card(page, 'In the backup').getByRole('button', { name: 'Move to trash' }).click();
  await newTextNote(page, 'Written later');

  await page.goto('/settings/data');
  await page.getByLabel('Import a backup').setInputFiles(file);
  const dialog = page.getByRole('dialog', { name: 'Import this backup?' });
  await dialog.getByText('Save a backup of my current data first').click();
  await dialog.getByRole('button', { name: 'Import' }).click();
  await expect(page.getByText('Backup imported.')).toBeVisible();

  await page.goto('/');
  await expect(card(page, 'Written later')).toHaveCount(1);
  await expect(card(page, 'In the backup')).toHaveCount(1);
});

test('a fresh Device imports without saving the nothing it holds', async ({ page, browser }) => {
  await page.goto('/');
  await newTextNote(page, 'In the backup');
  await page.goto('/settings/data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = await (await download).path();

  const device = await browser.newContext();
  try {
    const fresh = await device.newPage();
    await withoutSavePicker(fresh);
    let saved = false;
    fresh.on('download', () => {
      saved = true;
    });
    await fresh.goto('/settings/data');
    await fresh.getByLabel('Import a backup').setInputFiles(file);
    const dialog = fresh.getByRole('dialog', { name: 'Import this backup?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Import' }).click();
    await expect(fresh.getByText('Backup imported.')).toBeVisible();

    await fresh.goto('/');
    await expect(card(fresh, 'In the backup')).toHaveCount(1);
    expect(saved).toBe(false);
  } finally {
    await device.close();
  }
});
