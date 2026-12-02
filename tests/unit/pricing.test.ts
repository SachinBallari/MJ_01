import { expect, it } from "vitest";
import { pricing } from "@/features/booking/pricing";
it("rounds fees and tax independently to integer paise", () =>
  expect(pricing(12345, 10, 18)).toEqual({
    subtotalInPaise: 12345,
    platformFeeInPaise: 1235,
    taxInPaise: 222,
    totalInPaise: 13802,
  }));
it("supports zero commission", () =>
  expect(pricing(150000, 0, 18).totalInPaise).toBe(150000));
it("rejects invalid money and percentages", () => {
  for (const args of [
    [-1, 10, 18],
    [1.2, 10, 18],
    [100, 101, 18],
    [100, 10, NaN],
  ])
    expect(() => pricing(args[0], args[1], args[2])).toThrow();
});
