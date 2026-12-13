import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Loaded per test so each acceptance item reports its own failure while the module is missing.
type ConvertModule = {
  kmToMiles: (km: number) => number;
  milesToKm: (mi: number) => number;
};
const CONVERT_MODULE = '../../src/lib/convert';
async function loadConvert(): Promise<ConvertModule> {
  return (await import(/* @vite-ignore */ CONVERT_MODULE)) as ConvertModule;
}

const SRC_DIR = resolve(__dirname, '../../src');

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? listSourceFiles(full) : [full];
  });
}

describe('AC-2 conversion functions', () => {
  it('AC-2: milesToKm(1) is exactly 1.609344, kmToMiles(1) ≈ 0.621371192237334, round-trips hold and 1.609344 is the only constant in src/', async () => {
    const { kmToMiles, milesToKm } = await loadConvert();

    expect(milesToKm(1)).toBe(1.609344);
    expect(Math.abs(kmToMiles(1) - 0.621371192237334)).toBeLessThan(1e-9);

    for (const x of [0, 5, 26.2, 1e6]) {
      expect(Math.abs(milesToKm(kmToMiles(x)) - x)).toBeLessThan(1e-9);
    }

    const files = listSourceFiles(SRC_DIR);
    const withInverseLiteral = files.filter((f) => /0\.621371/.test(readFileSync(f, 'utf8')));
    expect(withInverseLiteral).toEqual([]);
    const withFactor = files.filter((f) => readFileSync(f, 'utf8').includes('1.609344'));
    expect(withFactor.map((f) => f.slice(SRC_DIR.length + 1).replaceAll('\\', '/'))).toEqual([
      'lib/convert.ts',
    ]);
  });
});
