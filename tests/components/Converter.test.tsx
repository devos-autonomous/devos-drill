import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

// The tests drive the real `/` route (src/app/page.tsx) the way a visitor does: by label and role.
// The page is loaded per test so each acceptance item reports its own failure while it is missing.
const PAGE_MODULE = '../../src/app/page';
async function renderHome() {
  const mod = (await import(/* @vite-ignore */ PAGE_MODULE)) as { default: ComponentType };
  const Page = mod.default;
  const user = userEvent.setup();
  render(<Page />);
  const km = screen.getByRole('textbox', { name: /kilometres/i }) as HTMLInputElement;
  const mi = screen.getByRole('textbox', { name: /miles/i }) as HTMLInputElement;
  return { user, km, mi };
}

type User = ReturnType<typeof userEvent.setup>;

async function enter(user: User, field: HTMLInputElement, text: string) {
  await user.clear(field);
  if (text !== '') await user.type(field, text);
}

/** The element(s) the field's aria-describedby points at that carry role="alert". */
function describingAlert(field: HTMLElement): HTMLElement | null {
  const ids = (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el?.getAttribute('role') === 'alert') return el;
  }
  return null;
}

function expectError(field: HTMLInputElement, other: HTMLInputElement, message: string) {
  expect(field.getAttribute('aria-invalid')).toBe('true');
  const alert = describingAlert(field);
  expect(alert, 'aria-describedby must reference an element with role="alert"').not.toBeNull();
  expect(alert?.textContent?.trim()).toBe(message);
  expect(other.value).toBe('');
}

function expectNoError(km: HTMLInputElement, mi: HTMLInputElement) {
  expect(screen.queryByRole('alert')).toBeNull();
  expect(km.getAttribute('aria-invalid')).not.toBe('true');
  expect(mi.getAttribute('aria-invalid')).not.toBe('true');
}

const NOT_A_NUMBER = 'Enter a number, for example 12.5';
const NEGATIVE = 'Enter 0 or a positive number';
const TOO_LARGE = 'Enter a number no larger than 1,000,000,000,000';

afterEach(() => cleanup());

describe('km ⇄ mile converter page', () => {
  it('AC-1: renders an h1 and two empty decimal textboxes "Kilometres" and "Miles" with no error', async () => {
    const { km, mi } = await renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    for (const field of [km, mi]) {
      expect(field.getAttribute('inputmode')).toBe('decimal');
      expect(field.value).toBe('');
      expect(field.getAttribute('aria-invalid')).not.toBe('true');
    }
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('AC-3: typing "5" into Kilometres shows 3.107 in Miles, then "0" shows 0', async () => {
    const { user, km, mi } = await renderHome();
    await enter(user, km, '5');
    expect(mi.value).toBe('3.107');
    await enter(user, km, '0');
    expect(mi.value).toBe('0');
  });

  it('AC-4: typing "26.2" into Miles shows 42.165 in Kilometres, then "10" shows 16.093', async () => {
    const { user, km, mi } = await renderHome();
    await enter(user, mi, '26.2');
    expect(km.value).toBe('42.165');
    await enter(user, mi, '10');
    expect(km.value).toBe('16.093');
  });

  it('AC-5: Miles drops trailing zeros and grouping: 1.609344 → 1, 100000 → 62137.119, 0.5 → 0.311', async () => {
    const { user, km, mi } = await renderHome();
    await enter(user, km, '1.609344');
    expect(mi.value).toBe('1');
    await enter(user, km, '100000');
    expect(mi.value).toBe('62137.119');
    await enter(user, km, '0.5');
    expect(mi.value).toBe('0.311');
  });

  it('AC-6: clearing a field or leaving only whitespace clears the other field with no error', async () => {
    const { user, km, mi } = await renderHome();
    for (const [source, other] of [
      [km, mi],
      [mi, km],
    ] as const) {
      await enter(user, source, '5');
      expect(other.value).not.toBe('');
      await user.clear(source);
      expect(other.value).toBe('');
      expectNoError(km, mi);

      await enter(user, source, '5');
      expect(other.value).not.toBe('');
      await enter(user, source, '   ');
      expect(other.value).toBe('');
      expectNoError(km, mi);
    }
  });

  it('AC-7: "abc", "1e3", "1.2.3", "--1" mark the field invalid, describe it with the alert and clear the other field', async () => {
    const { user, km, mi } = await renderHome();
    for (const [source, other] of [
      [km, mi],
      [mi, km],
    ] as const) {
      for (const bad of ['abc', '1e3', '1.2.3', '--1']) {
        await enter(user, other, '5');
        await enter(user, source, bad);
        expect(source.value).toBe(bad);
        expectError(source, other, NOT_A_NUMBER);
      }
    }
  });

  it('AC-8: "-3" shows "Enter 0 or a positive number", marks the field invalid and clears the other field', async () => {
    const { user, km, mi } = await renderHome();
    for (const [source, other] of [
      [km, mi],
      [mi, km],
    ] as const) {
      await enter(user, other, '5');
      await enter(user, source, '-3');
      expectError(source, other, NEGATIVE);
    }
  });

  it('AC-9: 1000000000001 is rejected with the upper-limit alert; 1000000000000 is accepted and converted', async () => {
    const { user, km, mi } = await renderHome();

    await enter(user, mi, '5');
    await enter(user, km, '1000000000001');
    expectError(km, mi, TOO_LARGE);
    await enter(user, km, '1000000000000');
    expectNoError(km, mi);
    expect(mi.value).toBe('621371192237.334');

    await enter(user, km, '5');
    await enter(user, mi, '1000000000001');
    expectError(mi, km, TOO_LARGE);
    await enter(user, mi, '1000000000000');
    expectNoError(km, mi);
    expect(km.value).toBe('1609344000000');
  });

  it('AC-10: "1,5" in Kilometres shows 0.932; "1,000.5" and "1,0,0" show the not-a-number alert', async () => {
    const { user, km, mi } = await renderHome();
    await enter(user, km, '1,5');
    expect(mi.value).toBe('0.932');
    expectNoError(km, mi);

    for (const bad of ['1,000.5', '1,0,0']) {
      await enter(user, km, '1,5');
      await enter(user, km, bad);
      expectError(km, mi, NOT_A_NUMBER);
    }
  });

  it('AC-11: correcting an invalid value to "5" removes the alert and aria-invalid and fills the other field', async () => {
    const { user, km, mi } = await renderHome();

    await enter(user, km, 'abc');
    expectError(km, mi, NOT_A_NUMBER);
    await enter(user, km, '5');
    expectNoError(km, mi);
    expect(km.hasAttribute('aria-describedby') ? describingAlert(km) : null).toBeNull();
    expect(mi.value).toBe('3.107');

    await enter(user, mi, 'abc');
    expectError(mi, km, NOT_A_NUMBER);
    await enter(user, mi, '5');
    expectNoError(km, mi);
    expect(km.value).toBe('8.047');
  });
});
