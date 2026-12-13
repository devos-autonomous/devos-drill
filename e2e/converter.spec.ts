import { expect, test, type Locator, type Page } from '@playwright/test';

const FORMAT_ERROR = 'Enter a number using digits and an optional dot (.) decimal separator';
const NEGATIVE_ERROR = 'Distance cannot be negative';
const MAX_ERROR = 'Enter a value of at most 1,000,000,000,000,000';

function fields(page: Page) {
  return {
    km: page.getByRole('textbox', { name: 'Kilometres' }),
    mi: page.getByRole('textbox', { name: 'Miles' }),
    status: page.getByRole('status'),
  };
}

/** Asserts the field is invalid and its aria-describedby points at an element with `message`. */
async function expectFieldError(page: Page, field: Locator, message: string) {
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(new RegExp(escapeRegExp(message)));
  const ids = (await field.getAttribute('aria-describedby')) ?? '';
  expect(ids.trim(), 'aria-describedby must be set').not.toBe('');
  const texts = await Promise.all(
    ids.trim().split(/\s+/).map((id) => page.locator(`[id="${id}"]`).textContent()),
  );
  expect(texts.join(' ')).toContain(message);
}

async function expectNoError(page: Page, field: Locator) {
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  for (const msg of [FORMAT_ERROR, NEGATIVE_ERROR, MAX_ERROR]) {
    await expect(page.getByText(msg, { exact: false })).toHaveCount(0);
  }
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('AC-1 km → mi', async ({ page }) => {
  const { km, mi, status } = fields(page);
  await expect(km).toHaveValue('');
  await expect(mi).toHaveValue('');
  await km.pressSequentially('10');
  await expect(mi).toHaveValue('6.213712');
  await expect(status).toHaveText('10 km = 6.213712 mi');
});

test('AC-2 mi → km', async ({ page }) => {
  const { km, mi, status } = fields(page);
  await mi.pressSequentially('26.2');
  await expect(km).toHaveValue('42.164813');
  await expect(status).toHaveText('26.2 mi = 42.164813 km');
});

test('AC-4 empty input clears, no error', async ({ page }) => {
  const { km, mi, status } = fields(page);
  for (const emptyish of ['', '   ']) {
    await km.fill('');
    await km.pressSequentially('10');
    await expect(mi).toHaveValue('6.213712');
    await km.fill(emptyish);
    await expect(mi).toHaveValue('');
    await expect(status).toHaveText('');
    await expectNoError(page, km);
    await expectNoError(page, mi);
  }
});

test('AC-5 non-numeric input is rejected', async ({ page }) => {
  const { km, mi, status } = fields(page);
  for (const [source, other] of [
    [km, mi],
    [mi, km],
  ] as const) {
    for (const bad of ['abc', '12abc', '1e3', '0x10', '1,5', '1.2.3', '--1']) {
      await source.fill('');
      await source.fill(bad);
      await expectFieldError(page, source, FORMAT_ERROR);
      await expect(other, `other field for ${bad}`).toHaveValue('');
      await expect(status).toHaveText('');
    }
    await source.fill('');
  }
});

test('AC-6 negative distance is rejected', async ({ page }) => {
  const { km, mi, status } = fields(page);
  for (const [source, other] of [
    [km, mi],
    [mi, km],
  ] as const) {
    await source.fill('-5');
    await expectFieldError(page, source, NEGATIVE_ERROR);
    await expect(other).toHaveValue('');
    await expect(status).toHaveText('');
    await source.fill('');
  }
});

test('AC-7 overflow is rejected at a fixed boundary', async ({ page }) => {
  const { km, mi, status } = fields(page);
  for (const [source, other] of [
    [km, mi],
    [mi, km],
  ] as const) {
    await source.fill('1000000000000001');
    await expectFieldError(page, source, MAX_ERROR);
    await expect(other).toHaveValue('');
    await expect(status).toHaveText('');

    await source.fill('1000000000000000');
    await expectNoError(page, source);
    await expect(other).not.toHaveValue('');
    await source.fill('');
  }
});

test('AC-9 accessible inputs', async ({ page }) => {
  for (const name of ['Kilometres', 'Miles']) {
    const input = page.getByRole('textbox', { name });
    await expect(input).toHaveAttribute('type', 'text');
    await expect(input).toHaveAttribute('inputmode', 'decimal');
    await expect(input).toHaveAttribute('autocomplete', 'off');
    const id = await input.getAttribute('id');
    expect(id, `${name} input needs an id for its <label for>`).toBeTruthy();
    const label = page.locator(`label[for="${id}"]`);
    await expect(label).toBeVisible();
    await expect(label).toHaveText(name);
  }
  await expect(page.getByRole('status')).toHaveCount(1);
});

test.describe('AC-11 locale-independent, re-parseable output', () => {
  test.use({ locale: 'de-DE' });

  test('AC-11 derived value is locale-independent and re-parseable', async ({ page }) => {
    const { km, mi, status } = fields(page);
    await mi.pressSequentially('1000');
    await expect(km).toHaveValue('1609.344');
    await expect(status).toHaveText('1000 mi = 1609.344 km');

    await km.press('End');
    await km.pressSequentially('5');
    await expect(km).toHaveValue('1609.3445');
    await expectNoError(page, km);
    await expect(mi).not.toHaveValue('');
  });
});

test('AC-12 switching fields clears the other field\'s error', async ({ page }) => {
  const { km, mi, status } = fields(page);
  await km.fill('abc');
  await expectFieldError(page, km, FORMAT_ERROR);

  await mi.pressSequentially('5');
  await expect(km).toHaveValue('8.04672');
  await expectNoError(page, km);
  await expect(status).toHaveText('5 mi = 8.04672 km');
});
