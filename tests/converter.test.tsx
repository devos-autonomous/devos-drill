import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Converter } from '../src/app/converter';
import { FORMAT_ERROR, MAX_ERROR, NEGATIVE_ERROR } from '../src/lib/convert';

// Vitest globals are off, so RTL cannot register its own afterEach cleanup.
afterEach(cleanup);

function setup() {
  const user = userEvent.setup();
  render(<Converter />);
  return {
    user,
    km: screen.getByRole('textbox', { name: 'Kilometres' }),
    mi: screen.getByRole('textbox', { name: 'Miles' }),
    status: screen.getByRole('status'),
  };
}

function expectNoError(field: HTMLElement) {
  expect(field).not.toHaveAttribute('aria-invalid');
  expect(field).not.toHaveAttribute('aria-describedby');
  for (const msg of [FORMAT_ERROR, NEGATIVE_ERROR, MAX_ERROR]) {
    expect(screen.queryByText(msg)).toBeNull();
  }
}

describe('Converter', () => {
  it('AC-1 km → mi', async () => {
    const { user, km, mi, status } = setup();
    await user.type(km, '10');
    expect(mi).toHaveValue('6.213712');
    expect(status).toHaveTextContent('10 km = 6.213712 mi');
  });

  it('AC-2 mi → km', async () => {
    const { user, km, mi, status } = setup();
    await user.type(mi, '26.2');
    expect(km).toHaveValue('42.164813');
    expect(status).toHaveTextContent('26.2 mi = 42.164813 km');
  });

  it.each(['', '   '])('AC-4 clearing to %j empties the other field without an error', async (v) => {
    const { user, km, mi, status } = setup();
    await user.type(km, '10');
    await user.clear(km);
    if (v) await user.type(km, v);
    expect(mi).toHaveValue('');
    expect(status).toHaveTextContent(/^$/);
    expectNoError(km);
    expectNoError(mi);
  });

  it.each(['abc', '12abc', '1e3', '0x10', '1,5', '1.2.3', '--1'])(
    'AC-5 %j is rejected on the source field only',
    async (bad) => {
      const { user, km, mi, status } = setup();
      await user.type(mi, bad);
      expect(mi).toHaveAttribute('aria-invalid', 'true');
      expect(mi).toHaveAccessibleDescription(FORMAT_ERROR);
      expect(km).toHaveValue('');
      expect(status).toHaveTextContent(/^$/);
    },
  );

  it('AC-6 negative distance is rejected', async () => {
    const { user, km, mi, status } = setup();
    await user.type(km, '-5');
    expect(km).toHaveAttribute('aria-invalid', 'true');
    expect(km).toHaveAccessibleDescription(NEGATIVE_ERROR);
    expect(mi).toHaveValue('');
    expect(status).toHaveTextContent(/^$/);
  });

  it('AC-7 overflow is rejected at a fixed boundary', async () => {
    const { user, km, mi, status } = setup();
    await user.type(km, '1000000000000001');
    expect(km).toHaveAttribute('aria-invalid', 'true');
    expect(km).toHaveAccessibleDescription(MAX_ERROR);
    expect(mi).toHaveValue('');
    expect(status).toHaveTextContent(/^$/);

    await user.clear(km);
    await user.type(km, '1000000000000000');
    expectNoError(km);
    expect(mi).not.toHaveValue('');
  });

  it('AC-9 accessible inputs and a single status region', () => {
    setup();
    for (const name of ['Kilometres', 'Miles']) {
      const input = screen.getByRole('textbox', { name });
      expect(input).toHaveAttribute('type', 'text');
      expect(input).toHaveAttribute('inputmode', 'decimal');
      expect(input).toHaveAttribute('autocomplete', 'off');
      expect(screen.getByText(name, { selector: 'label' })).toHaveAttribute('for', input.id);
    }
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('AC-11 derived value is ungrouped, dot-decimal and re-parseable', async () => {
    const { user, km, mi, status } = setup();
    await user.type(mi, '1000');
    expect(km).toHaveValue('1609.344');
    expect(status).toHaveTextContent('1000 mi = 1609.344 km');

    await user.type(km, '5');
    expect(km).toHaveValue('1609.3445');
    expectNoError(km);
    expect(mi).not.toHaveValue('');
  });

  it('AC-12 editing the other field clears the first field\'s error', async () => {
    const { user, km, mi, status } = setup();
    await user.type(km, 'abc');
    expect(km).toHaveAttribute('aria-invalid', 'true');

    await user.type(mi, '5');
    expect(km).toHaveValue('8.04672');
    expectNoError(km);
    expect(status).toHaveTextContent('5 mi = 8.04672 km');
  });
});
