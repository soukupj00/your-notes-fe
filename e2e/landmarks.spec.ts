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

test('the navbar is the banner and the content is the main', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('banner').getByRole('searchbox', { name: 'Search notes' })
  ).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('id', 'main-content');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeAttached();
  await expect(page.getByRole('main').getByRole('searchbox')).toHaveCount(0);
});

test('the sidebar is a navigation named Main', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Toggle navigation' }).click();

  await expect(page.getByRole('navigation', { name: 'Main', exact: true })).toBeVisible();
});
