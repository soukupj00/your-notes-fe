import { expect, type Page, test } from '@playwright/test';
import { skipTour } from './helpers';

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
  });
}
