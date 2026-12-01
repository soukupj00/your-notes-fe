import { expect, test } from '@playwright/test';
import { newTextNote, skipTour, wordsWhileFading } from './helpers.ts';

/** A confirm dialog fading out keeps its words; its callers clear what it was about as it closes. */

test.beforeEach(async ({ page }) => skipTour(page));

test('the merge dialog keeps naming both labels while it fades out', async ({ page }) => {
  await page.goto('/labels');
  for (const name of ['Alpha', 'Beta']) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Merge Alpha into…' }).click();
  await page.getByRole('menuitem', { name: 'Beta' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  expect(await wordsWhileFading(page)).toMatchObject({
    state: 'closed',
    description: 'Notes labelled "Alpha" will be labelled "Beta" instead, and "Alpha" is deleted.',
  });
});

test('the Import dialog keeps its counts while it fades out', async ({ page }) => {
  await page.addInitScript('delete window.showSaveFilePicker;');
  await page.goto('/');
  await newTextNote(page, 'In the backup');
  await page.goto('/settings/data');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByLabel('Import a backup').setInputFiles(await (await download).path());
  await expect(page.getByRole('dialog')).toBeVisible();

  const { state, description } = await wordsWhileFading(page);

  expect(state).toBe('closed');
  expect(description).toContain('1 note,');
});
