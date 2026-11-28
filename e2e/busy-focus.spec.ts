import { expect, type Page, test } from '@playwright/test';
import { signedInServer, signedOutServer, skipTour } from './helpers';

/**
 * A button busy with its own press stays focused (`aria-disabled`, not `disabled`): a `disabled`
 * button sends focus to `body` in Chrome, and it stays there when the button comes back.
 * Real browser only: jsdom never moves focus off a disabled button.
 */

test.beforeEach(async ({ page }) => skipTour(page));

/** Holds each matching request for a moment, so the busy state can be seen. */
async function slow(page: Page, url: string, answer: Parameters<Page['route']>[1]) {
  await page.route(url, async (route, request) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return answer(route, request);
  });
}

test('Sync now pressed by keyboard keeps focus while it runs and after', async ({ page }) => {
  await signedInServer(page);
  await slow(page, '**/api/changes**', (route) => route.abort());
  await page.goto('/settings/data');
  const syncNow = page.getByRole('button', { name: 'Sync now' });
  await expect(syncNow).not.toHaveAttribute('aria-disabled', 'true');

  await syncNow.focus();
  await page.keyboard.press('Enter');

  await expect(syncNow).toHaveAttribute('aria-disabled', 'true');
  await expect(syncNow).toBeFocused();
  await expect(syncNow).not.toHaveAttribute('aria-disabled', 'true');
  await expect(syncNow).toBeFocused();
});

test.describe('the Sign in form', () => {
  async function openSignIn(page: Page) {
    const posts: string[] = [];
    await signedOutServer(page);
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/session')) {
        posts.push(request.url());
      }
    });
    await slow(page, '**/api/session', (route) => route.fallback());
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Sign in' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sign in' });
    await dialog.getByLabel('Username').fill('ada');
    await dialog.getByLabel('Password', { exact: true }).fill('wrong password');
    return { dialog, posts };
  }

  test('a wrong password leaves focus on the submit pressed by keyboard', async ({ page }) => {
    const { dialog } = await openSignIn(page);
    const submit = dialog.getByRole('button', { name: 'Sign in' });

    await submit.focus();
    await page.keyboard.press('Enter');

    await expect(submit).toHaveAttribute('aria-disabled', 'true');
    await expect(submit).toBeFocused();
    await expect(dialog.getByRole('alert')).toBeVisible();
    await expect(submit).toBeFocused();
  });

  // A `disabled` default button blocked implicit submission; an `aria-disabled` one must too.
  test('Enter in a field while it is busy sends no second request', async ({ page }) => {
    const { dialog, posts } = await openSignIn(page);
    const password = dialog.getByLabel('Password', { exact: true });

    await password.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Sign in' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await password.press('Enter');
    await expect(dialog.getByRole('alert')).toBeVisible();

    expect(posts).toHaveLength(1);
  });
});
