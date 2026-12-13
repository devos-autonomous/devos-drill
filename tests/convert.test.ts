import { describe, expect, it } from 'vitest';
import { kmToMiles, milesToKm } from '../src/lib/convert';

describe('convert (pure functions)', () => {
  it('AC-4: milesToKm uses the exact international mile and round-trips within 1e-12 relative error', () => {
    expect(milesToKm(1)).toBe(1.609344);

    for (const x of [1, 0.1, 42.195, 1e6, 1e15]) {
      const roundTrip = milesToKm(kmToMiles(x));
      expect(Math.abs(roundTrip - x)).toBeLessThanOrEqual(1e-12 * x);
    }
  });
});
