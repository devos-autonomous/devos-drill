import { describe, expect, it } from 'vitest';
import { KM_PER_MILE, kmToMiles, milesToKm, parseDistance } from '../src/lib/convert';

describe('convert (pure module)', () => {
  it('AC-3 exact factor and round-trip', () => {
    expect(KM_PER_MILE).toBe(1.609344);
    expect(kmToMiles(1.609344)).toBeCloseTo(1, 12);
    expect(milesToKm(1)).toBeCloseTo(1.609344, 12);
    expect(kmToMiles(0)).toBe(0);
    expect(milesToKm(0)).toBe(0);
    const x = 123.456;
    expect(Math.abs(milesToKm(kmToMiles(x)) - x)).toBeLessThan(1e-9);
  });

  it('AC-8 accepted decimal forms', () => {
    const cases: Array<[string, number]> = [
      ['0.5', 0.5],
      ['.5', 0.5],
      ['12.', 12],
      [' 7 ', 7],
      ['0', 0],
    ];
    for (const [raw, expected] of cases) {
      const result = parseDistance(raw);
      expect(result, `parseDistance(${JSON.stringify(raw)})`).toMatchObject({ success: true });
      if (!result.success) throw new Error(`expected success for ${JSON.stringify(raw)}`);
      expect(result.data).toBeCloseTo(expected, 12);
    }
  });
});
