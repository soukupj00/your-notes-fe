import { expect, type Page, test } from '@playwright/test';
import { skipTour } from './helpers';

/** The navbar's Language menu is desktop-only; Settings → General serves the phone. */
test.skip(({ isMobile }) => isMobile);

test.beforeEach(async ({ page }) => {
  await skipTour(page);
});

async function openLanguageMenu(page: Page, name: string) {
  await page.getByRole('button', { name }).click();
  return page.getByRole('menu');
}

test('the language menu marks the current language as the checked choice', async ({ page }) => {
  await page.goto('/');

  const menu = await openLanguageMenu(page, 'Language');
  await expect(menu.getByRole('menuitemradio', { name: 'English' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
  await expect(menu.getByRole('menuitemradio', { name: 'Čeština' })).toHaveAttribute(
    'aria-checked',
    'false'
  );

  await menu.getByRole('menuitemradio', { name: 'Čeština' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Poznámky' })).toBeAttached();

  const czechMenu = await openLanguageMenu(page, 'Jazyk');
  await expect(czechMenu.getByRole('menuitemradio', { name: 'Čeština' })).toHaveAttribute(
    'aria-checked',
    'true'
  );
});
