import { expect, test } from '@playwright/test';
import { skipTour } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipTour(page);
});

for (const path of ['/', '/archive']) {
  test(`${path} has one search landmark holding the named search box`, async ({ page }) => {
    await page.goto(path);

    const search = page.getByRole('search');
    await expect(search).toHaveCount(1);
    await expect(search.getByRole('searchbox', { name: 'Search notes' })).toBeVisible();
  });
}
