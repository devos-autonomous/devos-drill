import { expect, test } from '@playwright/test';

test('AC-10 @smoke converter loads, converts km → mi and rejects invalid input', async ({ page }) => {
  await page.goto('/');
  const km = page.getByRole('textbox', { name: 'Kilometres' });
  const mi = page.getByRole('textbox', { name: 'Miles' });
  const status = page.getByRole('status');

  // AC-1
  await km.pressSequentially('10');
  await expect(mi).toHaveValue('6.213712');
  await expect(status).toHaveText('10 km = 6.213712 mi');

  // one invalid-input case (AC-5)
  await km.fill('abc');
  await expect(km).toHaveAttribute('aria-invalid', 'true');
  await expect(km).toHaveAccessibleDescription(
    /Enter a number using digits and an optional dot \(\.\) decimal separator/,
  );
  await expect(mi).toHaveValue('');
  await expect(status).toHaveText('');
});
