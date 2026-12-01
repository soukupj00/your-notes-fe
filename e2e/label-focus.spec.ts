import { expect, type Page, test } from '@playwright/test';
import { skipTour } from './helpers.ts';

/**
 * A label deleted or merged by keyboard hands focus to the row that followed it, else the one
 * before it, else the new-label field, or on a phone the heading, so no software keyboard rises;
 * otherwise Chrome drops focus to `body` with the row.
 */

async function createLabels(page: Page, ...names: string[]) {
  for (const name of names) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
}

async function confirmByKeyboard(page: Page, confirm: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: confirm, exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
}

async function deleteByKeyboard(page: Page, name: string) {
  await page.getByRole('button', { name: `Delete label ${name}` }).focus();
  await page.keyboard.press('Enter');
  await confirmByKeyboard(page, 'Delete');
}

async function mergeByKeyboard(page: Page, name: string, target: string) {
  await page.getByRole('button', { name: `Merge ${name} into…` }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: target }).focus();
  await page.keyboard.press('Enter');
  await confirmByKeyboard(page, 'Merge');
}

test.beforeEach(async ({ page }) => {
  await skipTour(page);
  await page.goto('/labels');
});

test('focus moves to the neighbouring row, then to the new-label field or heading', async ({
  page,
  isMobile,
}) => {
  await createLabels(page, 'Alpha', 'Beta', 'Gamma');

  await deleteByKeyboard(page, 'Beta');
  await expect(page.getByRole('button', { name: 'Move label Gamma' })).toBeFocused();

  await mergeByKeyboard(page, 'Gamma', 'Alpha');
  await expect(page.getByRole('button', { name: 'Move label Alpha' })).toBeFocused();

  await deleteByKeyboard(page, 'Alpha');
  const fallback = isMobile
    ? page.getByRole('heading', { name: 'Labels', level: 1 })
    : page.getByRole('textbox', { name: 'Label name' });
  await expect(fallback).toBeFocused();
});

test('Escape on the merge dialog hands focus back to the Merge button', async ({ page }) => {
  await createLabels(page, 'Alpha', 'Beta');
  const merge = page.getByRole('button', { name: 'Merge Alpha into…' });
  await merge.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('menuitem', { name: 'Beta' }).focus();
  await page.keyboard.press('Enter');
  // As slow as a person: the menu's own hand-back to its button lands while the dialog opens.
  await page.waitForFunction(
    `document.querySelector('[role=dialog]')?.getAnimations().length === 0`
  );

  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(merge).toBeFocused();
});
