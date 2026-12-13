import { expect, test } from '@playwright/test';

test('AC-11: converts 5 km to 3.1069 mi on the home page', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Kilometres ↔ miles' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Distance' }).fill('5');

  await expect(page.getByRole('status').and(page.locator('output'))).toHaveText('3.1069 mi');
});
