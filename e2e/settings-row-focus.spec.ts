import { expect, type Page, test } from '@playwright/test';
import { signedInServer, skipTour, wordsWhileFading } from './helpers.ts';

/**
 * A Device removed by keyboard hands focus to the next row's Remove, else the previous one's,
 * else Add a Device. A fast server takes the row while the confirm dialog is still fading out, a
 * slow one after it has gone; both used to leave focus on `body`, as a dismissed dialog did.
 */

const AT = '2026-01-01T00:00:00.000Z';

async function serverWithDevices(page: Page, names: string[], answerAfterMs: number) {
  const device = (name: string, current = false) => {
    const id = crypto.randomUUID();
    return {
      id,
      name,
      createdAt: AT,
      lastSeenAt: AT,
      current,
      _links: { self: { href: `/api/devices/${id}` } },
    };
  };
  const self = device('Phone', true);
  let others = names.map((name) => device(name));
  await signedInServer(page);
  await page.route('**/api/devices', (route) =>
    route.fulfill({
      contentType: 'application/hal+json',
      body: JSON.stringify({
        _links: { self: { href: '/api/devices' } },
        _embedded: { devices: [self, ...others] },
      }),
    })
  );
  await page.route('**/api/devices/*', async (route, request) => {
    if (request.method() !== 'DELETE') return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, answerAfterMs));
    others = others.filter((d) => !request.url().endsWith(d.id));
    await route.fulfill({ status: 204 });
  });
}

async function removeByKeyboard(page: Page, name: string) {
  await page.getByRole('button', { name: `Remove ${name}` }).focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Remove', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => skipTour(page));

for (const [server, answerAfterMs] of [
  ['a fast', 0],
  ['a slow', 600],
] as const) {
  test(`on ${server} server focus moves to the neighbouring Remove, then to Add a Device`, async ({
    page,
  }) => {
    await serverWithDevices(page, ['Laptop', 'Tablet', 'Watch'], answerAfterMs);
    await page.goto('/settings/account');

    await removeByKeyboard(page, 'Tablet');
    await expect(page.getByRole('button', { name: 'Remove Watch' })).toBeFocused();

    await removeByKeyboard(page, 'Watch');
    await expect(page.getByRole('button', { name: 'Remove Laptop' })).toBeFocused();

    await removeByKeyboard(page, 'Laptop');
    await expect(page.getByRole('button', { name: 'Add a Device' })).toBeFocused();
  });
}

test('Escape on the Remove dialog hands focus back to its Remove', async ({ page }) => {
  await serverWithDevices(page, ['Laptop'], 0);
  await page.goto('/settings/account');
  const remove = page.getByRole('button', { name: 'Remove Laptop' });

  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(remove).toBeFocused();
});

test('the Remove dialog keeps naming its Device while it fades out', async ({ page }) => {
  await serverWithDevices(page, ['Laptop'], 0);
  await page.goto('/settings/account');
  await page.getByRole('button', { name: 'Remove Laptop' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();

  expect(await wordsWhileFading(page)).toMatchObject({ state: 'closed', title: 'Remove Laptop?' });
});
