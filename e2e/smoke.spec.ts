import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Request } from '@playwright/test';

const SRC_DIR = resolve(__dirname, '../src');

function listSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? listSourceFiles(full) : [full];
  });
}

test('AC-1: navigating to / serves the converter with an h1 and two empty decimal fields', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveURL(/\/$/);

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const km = page.getByRole('textbox', { name: /kilometres/i });
  const mi = page.getByRole('textbox', { name: /miles/i });
  for (const field of [km, mi]) {
    await expect(field).toHaveValue('');
    await expect(field).toHaveAttribute('inputmode', 'decimal');
  }
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AC-13: @smoke typing 5 into Kilometres shows 3.107 in Miles', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: /kilometres/i }).pressSequentially('5');
  await expect(page.getByRole('textbox', { name: /miles/i })).toHaveValue('3.107');
});

test('AC-12: @smoke converting makes no fetch/XHR or cross-origin request and writes no cookie or storage', async ({
  page,
  context,
  baseURL,
}) => {
  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await page.waitForLoadState('networkidle');

  const requests: Request[] = [];
  page.on('request', (r) => requests.push(r));

  await page.getByRole('textbox', { name: /kilometres/i }).pressSequentially('26.2');
  await expect(page.getByRole('textbox', { name: /miles/i })).toHaveValue('16.28');
  await page.getByRole('textbox', { name: /miles/i }).fill('');
  await page.getByRole('textbox', { name: /miles/i }).pressSequentially('10');
  await expect(page.getByRole('textbox', { name: /kilometres/i })).toHaveValue('16.093');
  await page.waitForLoadState('networkidle');

  const appOrigin = new URL(baseURL ?? page.url()).origin;
  const dataRequests = requests.filter((r) => ['fetch', 'xhr'].includes(r.resourceType()));
  expect(dataRequests.map((r) => `${r.method()} ${r.url()}`)).toEqual([]);
  const crossOrigin = requests.filter((r) => {
    const url = new URL(r.url());
    return url.protocol.startsWith('http') && url.origin !== appOrigin;
  });
  expect(crossOrigin.map((r) => r.url())).toEqual([]);

  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);

  // Static half: the conversion has no server boundary to reach.
  expect(existsSync(join(SRC_DIR, 'app', 'api'))).toBe(false);
  const serverModules = listSourceFiles(SRC_DIR).filter((f) =>
    /^\s*(['"])use server\1/m.test(readFileSync(f, 'utf8')),
  );
  expect(serverModules).toEqual([]);
});
