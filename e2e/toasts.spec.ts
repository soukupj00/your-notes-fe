import { expect, type Page, test } from '@playwright/test';
import { card, closeNote, newTextNote, skipTour, startNote } from './helpers';

async function labelsIn(page: Page, theme: 'light' | 'dark') {
  await skipTour(page);
  await page.addInitScript(`localStorage.setItem('vite-ui-theme', '${theme}')`);
  await page.goto('/labels');
}

/** Creates two labels and arranges them Z to A, which toasts an Undo. */
async function arrange(page: Page) {
  for (const name of ['Alpha', 'Beta']) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Arrange labels' }).click();
  await page.getByRole('menuitem', { name: 'Z to A' }).click();
  const toast = page.locator('[data-sonner-toast]', { hasText: 'Labels arranged Z to A' });
  await expect(toast).toBeVisible();
  return toast;
}

/** A token's colour as the browser serialises it, for comparing with a computed colour. */
const tokenColour = (page: Page, token: string) =>
  page.locator('body').evaluate((body, name) => {
    const probe = body.ownerDocument.createElement('div');
    probe.style.color = `var(${name})`;
    body.append(probe);
    const colour = body.ownerDocument.defaultView?.getComputedStyle(probe).color ?? '';
    probe.remove();
    return colour;
  }, token);

for (const theme of ['light', 'dark'] as const) {
  test(`in the ${theme} theme a toast takes the theme's colours, not Sonner's`, async ({
    page,
  }) => {
    await labelsIn(page, theme);
    const toast = await arrange(page);
    const [popover, foreground, border] = await Promise.all(
      ['--popover', '--popover-foreground', '--border'].map((token) => tokenColour(page, token))
    );

    await expect(toast).toHaveCSS('background-color', popover);
    await expect(toast).toHaveCSS('color', foreground);
    await expect(toast).toHaveCSS('border-top-color', border);
    await expect(toast.getByRole('button', { name: 'Undo' })).toHaveCSS(
      'background-color',
      foreground
    );
    const close = toast.getByRole('button', { name: 'Close notification' });
    await expect(close).toHaveCSS('background-color', popover);
    await expect(close).toHaveCSS('color', foreground);
    await expect(close).toHaveCSS('border-top-color', border);
  });
}

// An Arrange can be undone nowhere else, so its Undo outlasts an ordinary toast.
test('the Undo of an Arrange stays ten seconds', async ({ page }) => {
  await labelsIn(page, 'light');
  // Installed only now, so the page loads on real time and Sonner's timer is the fake one.
  await page.clock.install();
  const toast = await arrange(page);

  await page.clock.runFor(9000);
  await expect(toast.getByRole('button', { name: 'Undo' })).toBeVisible();
  await page.clock.runFor(2000);
  await expect(toast).toHaveCount(0);
});

test('an archive’s Undo, undone in Archive too, leaves after three seconds', async ({ page }) => {
  await skipTour(page);
  await page.goto('/');
  await newTextNote(page, 'Groceries');
  await page.clock.install();
  await card(page, 'Groceries').getByRole('button', { name: 'Archive' }).click();
  const toast = page.locator('[data-sonner-toast]', { hasText: 'Note archived' });
  await expect(toast).toBeVisible();

  await page.clock.runFor(2500);
  await expect(toast).toBeVisible();
  await page.clock.runFor(1000);
  await expect(toast).toHaveCount(0);
});

test('the close button takes a toast away', async ({ page }) => {
  await labelsIn(page, 'light');
  const toast = await arrange(page);

  await toast.getByRole('button', { name: 'Close notification' }).click();
  await expect(toast).toHaveCount(0);
});

test('a toast with a button hides while a Note is open, and comes back after', async ({
  page,
  isMobile,
}) => {
  await labelsIn(page, 'light');
  const toast = await arrange(page);
  if (isMobile) await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('link', { name: 'Notes', exact: true }).click();

  await startNote(page, 'Note');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await expect(toast).toBeHidden();
  await closeNote(page);
  await expect(toast).toBeVisible();
});

test('on a phone a toast stands above the ＋, leaving it free', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the floating ＋ is the phone’s');
  await skipTour(page);
  await page.goto('/');
  await newTextNote(page, 'Groceries');
  await card(page, 'Groceries').getByRole('button', { name: 'Archive' }).click();
  const toast = page.locator('[data-sonner-toast]', { hasText: 'Note archived' });
  const dial = page.getByRole('button', { name: 'New note' });

  // Retried: the toast slides in from below.
  await expect(async () => {
    const [drawn, free] = [await toast.boundingBox(), await dial.boundingBox()];
    if (!drawn || !free) throw new Error('no box');
    expect(drawn.y + drawn.height).toBeLessThanOrEqual(free.y);
  }).toPass({ timeout: 2000 });
});
