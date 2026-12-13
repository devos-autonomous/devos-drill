import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import Page from '../src/app/page';

afterEach(() => cleanup());

type User = ReturnType<typeof userEvent.setup>;

function setup() {
  const user = userEvent.setup();
  const utils = render(<Page />);
  return { user, ...utils };
}

function distanceInput(): HTMLInputElement {
  return screen.getByRole('textbox', { name: /distance/i }) as HTMLInputElement;
}

/** The result is the <output> element (implicit role "status"). */
function result(): HTMLElement {
  const out = screen.getAllByRole('status').find((el) => el.tagName === 'OUTPUT');
  if (!out) throw new Error('No <output> element with role "status" found');
  return out;
}

/** Direction may be a <select> or a radio group; support both, select by visible name. */
async function chooseDirection(user: User, name: 'Kilometres to miles' | 'Miles to kilometres') {
  const radio = screen.queryByRole('radio', { name });
  if (radio) {
    await user.click(radio);
    return;
  }
  const select = screen.getByRole('combobox');
  await user.selectOptions(select, screen.getByRole('option', { name }));
}

async function typeDistance(user: User, value: string) {
  const input = distanceInput();
  await user.clear(input);
  if (value !== '') await user.type(input, value);
}

/** Error rule: aria-invalid="true", aria-describedby → element holding the message, empty result. */
function expectError(message: string) {
  const input = distanceInput();
  expect(input).toHaveAttribute('aria-invalid', 'true');
  const describedBy = input.getAttribute('aria-describedby');
  expect(describedBy, 'input must have aria-describedby').toBeTruthy();
  const ids = (describedBy ?? '').split(/\s+/).filter(Boolean);
  const texts = ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? null);
  expect(texts).toContain(message);
  expect(result()).toHaveTextContent(/^$/);
}

function expectValid(text: string) {
  expect(result()).toHaveTextContent(text, { normalizeWhitespace: true });
  expect(result().textContent?.trim()).toBe(text);
  expect(distanceInput().getAttribute('aria-invalid') ?? 'false').toBe('false');
}

describe('converter page', () => {
  it('AC-1: typing 10 with default km → mi shows 6.2137 mi without submitting', async () => {
    const { user } = setup();
    expect(screen.queryByRole('button', { name: /convert|submit/i })).toBeNull();
    await user.type(distanceInput(), '10');
    expectValid('6.2137 mi');
  });

  it('AC-2: typing 10 with mi → km selected shows 16.0934 km', async () => {
    const { user } = setup();
    await chooseDirection(user, 'Miles to kilometres');
    await user.type(distanceInput(), '10');
    expectValid('16.0934 km');
  });

  it('AC-3: switching direction re-converts the entered value without re-typing', async () => {
    const { user } = setup();
    await user.type(distanceInput(), '10');
    expectValid('6.2137 mi');
    await chooseDirection(user, 'Miles to kilometres');
    expect(distanceInput()).toHaveValue('10');
    expectValid('16.0934 km');
  });

  it('AC-5: clearing or whitespace-only input after editing shows "Enter a distance"', async () => {
    const { user } = setup();
    await user.type(distanceInput(), '10');
    await user.clear(distanceInput());
    expectError('Enter a distance');

    await user.type(distanceInput(), '10');
    expectValid('6.2137 mi');
    await typeDistance(user, '   ');
    expectError('Enter a distance');
  });

  it('AC-6: abc, 12px, 1,5 and NaN show "Enter a number"', async () => {
    const { user } = setup();
    for (const bad of ['abc', '12px', '1,5', 'NaN']) {
      await typeDistance(user, bad);
      expectError('Enter a number');
    }
  });

  it('AC-7: -5 shows "Distance cannot be negative"', async () => {
    const { user } = setup();
    await user.type(distanceInput(), '-5');
    expectError('Distance cannot be negative');
  });

  it('AC-8: 1e15 is accepted (inclusive bound) and 1e16 is rejected', async () => {
    const { user } = setup();
    await typeDistance(user, '1e15');
    expectValid('621,371,192,237,333.9 mi');

    await typeDistance(user, '1e16');
    expectError('Distance must be 1,000,000,000,000,000 or less');
  });

  it('AC-9: 0 and scientific notation 1e3 are valid', async () => {
    const { user } = setup();
    await typeDistance(user, '0');
    expectValid('0 mi');

    await typeDistance(user, '1e3');
    expectValid('621.3712 mi');
  });

  it('AC-10: on load the message live region exists empty and the input is a decimal text field, not invalid', () => {
    const { container } = setup();
    const input = distanceInput();
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(input.getAttribute('aria-invalid')).not.toBe('true');

    const message = container.querySelector('[aria-live="polite"][aria-atomic="true"]:not(output)');
    expect(message, 'message element with aria-live="polite" aria-atomic="true"').not.toBeNull();
    expect(message?.textContent?.trim()).toBe('');
  });
});
