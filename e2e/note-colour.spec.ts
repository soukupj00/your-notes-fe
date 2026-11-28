import { expect, type Locator, test } from '@playwright/test';
import { card, closeNote, newTextNote, skipTour } from './helpers';

const backgroundOf = (target: Locator) =>
  target.evaluate((el) => el.ownerDocument.defaultView?.getComputedStyle(el).backgroundColor ?? '');

test('the open Note wears its Card colour', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await page.goto('/');
  await newTextNote(page, 'Teal note');
  const surface = () => card(page, 'Teal note').locator('[data-slot="note-card-surface"]');
  const plain = await backgroundOf(surface());

  await card(page, 'Teal note').getByRole('heading').click();
  const dialog = page.getByRole('dialog', { name: 'Teal note' });
  await dialog.getByRole('button', { name: 'Card colour' }).click();
  await page.getByRole('button', { name: 'Teal', exact: true }).click();
  await expect(dialog).toHaveAttribute('data-note-color', 'teal');
  // Read once the background's transition has run, even the reduced-motion 0.01ms: mid-transition
  // Chrome reports an `oklab()` blend.
  await expect.poll(() => dialog.evaluate((el) => el.getAnimations().length)).toBe(0);
  const open = await backgroundOf(dialog);
  expect(open).not.toBe(plain);

  await closeNote(page);
  expect(await backgroundOf(surface())).toBe(open);
});
