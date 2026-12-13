import { describe, expect, it } from 'vitest';
import { formatDistance, kmToMiles, parseDistance } from '../src/lib/convert';

describe('negative zero', () => {
  it.each(['-0', '-0.000', '-.0'])('parseDistance(%j) yields +0, not -0', (raw) => {
    const result = parseDistance(raw);
    expect(result.success).toBe(true);
    if (result.success) expect(Object.is(result.data, -0)).toBe(false);
  });

  it('formatDistance never prints a minus sign for zero', () => {
    expect(formatDistance(-0)).toBe('0');
    expect(formatDistance(kmToMiles(-0))).toBe('0');
  });
});
