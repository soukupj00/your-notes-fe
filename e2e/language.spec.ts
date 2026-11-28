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

test("the page's language follows the app's, through a Drawing", async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'en');

  const menu = await openLanguageMenu(page, 'Language');
  await expect(menu.getByText('Čeština', { exact: true })).toHaveAttribute('lang', 'cs');
  await menu.getByRole('menuitemradio', { name: 'Čeština' }).click();
  await expect(html).toHaveAttribute('lang', 'cs');

  await page.getByRole('button', { name: 'Kresba', exact: true }).click();
  await expect(page.locator('canvas.interactive')).toBeVisible();
  // Excalidraw sets `dir` beside its own `lang`, so this waits for that write to have happened.
  await expect(html).toHaveAttribute('dir', 'ltr');
  await expect(html).toHaveAttribute('lang', 'cs');

  await page
    .getByRole('dialog', { name: 'Kresba', exact: true })
    .getByRole('button', { name: 'Zrušit' })
    .click();
  await expect(page.locator('canvas.interactive')).toBeHidden();
  await expect(html).toHaveAttribute('lang', 'cs');
});
