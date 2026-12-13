import { z } from 'zod';

/** Exact international mile in kilometres (NIST SP 811 B.8). */
export const KM_PER_MILE = 1.609344;

/** Largest accepted distance; anything above is rejected with MAX_ERROR. */
export const MAX_DISTANCE = 1e15;

export const FORMAT_ERROR = 'Enter a number using digits and an optional dot (.) decimal separator';
export const NEGATIVE_ERROR = 'Distance cannot be negative';
export const MAX_ERROR = 'Enter a value of at most 1,000,000,000,000,000';

export function kmToMiles(km: number): number {
  return km / KM_PER_MILE;
}

export function milesToKm(miles: number): number {
  return miles * KM_PER_MILE;
}

/** Optional leading minus, then digits with an optional dot: "12", "12.", ".5", "0.5". */
const DECIMAL_PATTERN = /^-?(?:\d+\.?\d*|\.\d+)$/;

// Validates the trimmed raw string; never z.coerce.number(), which turns "" into 0 (ADR 0002).
const distanceSchema = z
  .string()
  .regex(DECIMAL_PATTERN, FORMAT_ERROR)
  // `+ 0` folds -0 into 0 so "-0" never renders as a signed distance.
  .transform((s) => Number(s) + 0)
  .pipe(z.number().nonnegative(NEGATIVE_ERROR).max(MAX_DISTANCE, MAX_ERROR));

export type ParseDistanceResult =
  | { success: true; data: number }
  | { success: false; empty: true }
  | { success: false; empty: false; error: string };

/**
 * Parses a raw field value. Blank or whitespace-only input is `empty` (no error, per AC-4);
 * otherwise returns the number or the first fixed error message.
 */
export function parseDistance(raw: string): ParseDistanceResult {
  const trimmed = raw.trim();
  if (trimmed === '') return { success: false, empty: true };
  const result = distanceSchema.safeParse(trimmed);
  if (result.success) return { success: true, data: result.data };
  return { success: false, empty: false, error: result.error.issues[0]?.message ?? FORMAT_ERROR };
}

const distanceFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 6,
  useGrouping: false,
  // Distances are non-negative; never print "-0" for -0 or values that round to zero.
  signDisplay: 'negative',
});

/** Fixed en-US, no-grouping, dot-decimal output that parseDistance can always re-parse. */
export function formatDistance(value: number): string {
  return distanceFormatter.format(value);
}
