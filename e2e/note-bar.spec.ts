import { expect, test } from '@playwright/test';
import { skipTour, startNote } from './helpers';

test('labels scroll on one line above the controls, which keep their row', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await skipTour(page);
  await page.goto('/labels');
  const names = ['Groceries', 'Work projects', 'Personal errands', 'Ideas', 'Receipts'];
  for (const name of names) {
    await page.getByRole('textbox', { name: 'Label name' }).fill(name);
    await page.getByRole('button', { name: 'Create label' }).click();
    await expect(page.getByRole('textbox', { name: `Rename label ${name}` })).toBeVisible();
  }
  await page.goto('/');
  await startNote(page, 'Note');
  const trigger = page.getByRole('button', { name: 'Label', exact: true });
  const bell = page.getByRole('button', { name: 'Add reminder' });
  const middle = async (button: typeof bell) => {
    const box = await button.boundingBox();
    if (!box) throw new Error('no box');
    return box.y + box.height / 2;
  };
  // Retried: the bar is measured while the Note's dialog still settles.
  const expectOneRow = () =>
    expect(async () =>
      expect(Math.abs((await middle(trigger)) - (await middle(bell)))).toBeLessThan(2)
    ).toPass({ timeout: 2000 });
  await expectOneRow();
  const bellBefore = await bell.boundingBox();

  await trigger.click();
  const popover = page.locator('[data-radix-popper-content-wrapper]');
  for (const name of names) await popover.getByText(name).click();
  await page.keyboard.press('Escape');

  const pills = page.getByRole('button', { name: /^Remove label / });
  await expect(pills).toHaveCount(names.length);
  const rows = new Set(
    await pills.evaluateAll((all) => all.map((x) => x.getBoundingClientRect().y))
  );
  expect(rows.size).toBe(1);
  await expectOneRow();
  expect((await bell.boundingBox())?.x).toBeCloseTo(bellBefore?.x ?? Number.NaN, 0);
});
