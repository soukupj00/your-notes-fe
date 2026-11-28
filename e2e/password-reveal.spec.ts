import { expect, test } from '@playwright/test';
import { signedOutServer, skipTour } from './helpers.ts';

test('the password shows mid-typing and typing goes on where it was', async ({
  page,
  isMobile,
}) => {
  await skipTour(page);
  await signedOutServer(page, { setupNeeded: true });
  await page.goto('/pair#setup-code');
  const password = page.getByLabel('Password', { exact: true });
  const reveal = page.getByRole('button', { name: 'Show password' });

  await password.click();
  await page.keyboard.type('correct');
  if (isMobile) {
    // A tap keeps focus in the field, so a phone's keyboard stays up.
    await reveal.tap();
    await expect(password).toBeFocused();
  } else {
    await reveal.click();
    await password.click();
    await page.keyboard.press('End');
  }
  await page.keyboard.type(' horse');

  await expect(reveal).toHaveAttribute('aria-pressed', 'true');
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('correct horse');
});
