import { expect, type Locator, type Page, test } from '@playwright/test';
import { skipTour, startNote } from './helpers';

/** DESIGN.md's 44px Touch Rule, on the phone project, whose pointer is coarse. */

const FLOOR = 44;
/** Inside a popover a 44px field measured 43.99997: sub-pixel rounding, not a short field. */
const SUBPIXEL = 0.01;

/** Retried: a popover's first frame is scaled, even with its entrance cut short. */
async function expectFloor(controls: Locator, sides: ('width' | 'height')[]) {
  await controls.first().waitFor();
  for (const control of await controls.all()) {
    const name = await control.getAttribute('aria-label');
    await expect(async () => {
      const box = await control.boundingBox();
      for (const side of sides)
        expect(box?.[side], `${name} ${side}`).toBeGreaterThanOrEqual(FLOOR - SUBPIXEL);
    }).toPass({ timeout: 2000 });
  }
}

const expectTall = (controls: Locator) => expectFloor(controls, ['height']);

async function voiceNote(page: Page) {
  await page.context().grantPermissions(['microphone']);
  await startNote(page, 'Note');
  await page.getByTestId('editor-toolbar').getByRole('button', { name: 'Insert' }).click();
  await page.getByRole('button', { name: 'Record audio' }).click();
  // The Insert menu is modal and stays open, so the recorder's Stop is hidden until it closes.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: /^Play / })).toBeEnabled();
}

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the floor is for a coarse pointer');
  await skipTour(page);
  await page.goto('/');
});

test('the audio player is reached by a fingertip', async ({ page }) => {
  await voiceNote(page);

  await expectTall(page.getByRole('slider', { name: /^Seek / }));
});
