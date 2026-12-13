import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MI_IN_KM, formatDistance, kmToMi, miToKm } from "../src/lib/conversion";

describe("conversion", () => {
  it("AC-5: converts with the exact international mile and round-trips within 1e-12", () => {
    expect(MI_IN_KM).toBe(1.609344);
    expect(miToKm(1)).toBe(1.609344);
    expect(Math.abs(kmToMi(1.609344) - 1)).toBeLessThanOrEqual(1e-12);
    for (const x of [0, 1, 0.1, 123.456, 1e12]) {
      expect(Math.abs(kmToMi(miToKm(x)) - x)).toBeLessThanOrEqual(1e-12 * Math.max(1, Math.abs(x)));
    }
    const source = readFileSync(resolve(__dirname, "../src/lib/conversion.ts"), "utf8");
    expect(source.split("1.609344").length - 1).toBe(1);
  });

  it("AC-6: formats en-GB with at most 3 fraction digits, halfExpand, and a unit suffix", () => {
    expect(formatDistance(1609.344, "km")).toBe("1,609.344 km");
    expect(formatDistance(0.62137, "mi")).toBe("0.621 mi");
    expect(formatDistance(1.2427, "mi")).toBe("1.243 mi");
    expect(formatDistance(0.0625, "km")).toBe("0.063 km");
    expect(formatDistance(0, "mi")).toBe("0 mi");
  });
});
