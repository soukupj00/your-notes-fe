import { expect, test } from '@playwright/test';
import { signedOutServer, skipTour } from './helpers';

test.beforeEach(async ({ page }) => skipTour(page));

// Focus lands on a view's heading only after a navigation; the first load starts at the top.
for (const path of ['/', '/archive', '/settings']) {
  test(`the first Tab on a cold ${path} reaches the skip link`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
    await expect.poll(() => page.evaluate('document.activeElement === document.body')).toBe(true);

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  });
}

test('a cold Account page that sends a signed-out user home is still a cold start', async ({
  page,
}) => {
  await signedOutServer(page);
  // Slow enough that the page waits on the answer, so the redirect comes after the first load.
  await page.route('**/api/session', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fallback();
  });
  await page.goto('/settings/account');
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeAttached();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
});

test('the skip link shows as a small chip in the corner while focused, and is gone after', async ({
  page,
}) => {
  await page.goto('/');
  const link = page.getByRole('link', { name: 'Skip to content' });
  await link.focus();

  // Polled: it slides in.
  await expect
    .poll(async () => {
      const box = await link.boundingBox();
      return box && box.y >= 0 && box.height < 60 && box.width < 200;
    })
    .toBe(true);

  await link.blur();
  await expect.poll(async () => ((await link.boundingBox())?.y ?? 0) + 60 <= 0).toBe(true);
});
