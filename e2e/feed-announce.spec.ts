import { expect, test } from '@playwright/test';
import { newTextNote, skipTour } from './helpers';

test('the Feed says what a search and a sort did', async ({ page }) => {
  await skipTour(page);
  await page.goto('/');
  await newTextNote(page, 'Groceries');
  await newTextNote(page, 'Gift ideas');
  const status = page.locator('#main-content').getByRole('status');
  await expect(status).toBeEmpty();

  await page.getByRole('searchbox').pressSequentially('gif');
  await expect(status).toHaveText('1 note');

  await page.getByRole('searchbox').pressSequentially('zzz');
  await expect(status).toHaveText('No matches');

  await page.getByRole('searchbox').clear();
  await expect(status).toHaveText('2 notes');
  await page.getByRole('button', { name: 'Sort notes' }).click();
  await page.getByRole('radio', { name: 'Title' }).click();
  await expect(status).toHaveText('Sorted by Title, Z to A, 2 notes');
});
