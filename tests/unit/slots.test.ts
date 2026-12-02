import { it, expect } from "vitest";
import { dayKeys, slotsForDay } from "@/features/booking/slots";
const day = "2026-12-07",
  now = new Date("2026-12-06T18:31:00Z"),
  rules = [{ weekday: 1, startMinute: 540, endMinute: 720 }],
  first = "2026-12-07T03:30:00.000Z",
  next = "2026-12-07T04:30:00.000Z",
  last = "2026-12-07T05:30:00.000Z";
const range = {
  date: new Date(day),
  isBlocked: false,
  startMinute: 780,
  endMinute: 840,
};
const booking = {
  startAt: new Date("2026-12-07T04:00:00Z"),
  endAt: new Date("2026-12-07T05:00:00Z"),
  status: "CONFIRMED",
  holdExpiresAt: null,
};
it("uses the IST date at UTC midnight boundaries", () =>
  expect(dayKeys(now, 2)).toEqual([day, "2026-12-08"]));
it("generates full duration slots and extra hours", () =>
  expect(slotsForDay(day, 60, rules, [range], [], now)).toEqual([
    first,
    next,
    last,
    "2026-12-07T07:30:00.000Z",
  ]));
it("blocks a day including its weekly slots", () =>
  expect(
    slotsForDay(day, 60, rules, [{ ...range, isBlocked: true }], [], now),
  ).toEqual([]));
it("subtracts overlapping intervals across distinct start times", () =>
  expect(slotsForDay(day, 60, rules, [], [booking], now)).toEqual([last]));
it("retains an active hold and releases an expired one", () => {
  for (const [expiry, count] of [
    [+now + 60000, 1],
    [+now - 1, 3],
  ])
    expect(
      slotsForDay(
        day,
        60,
        rules,
        [],
        [
          {
            ...booking,
            status: "PENDING_PAYMENT",
            holdExpiresAt: new Date(expiry),
          },
        ],
        now,
      ),
    ).toHaveLength(count);
});
it("allows a cancelled session to be rebooked and omits elapsed slots", () =>
  expect(
    slotsForDay(
      day,
      60,
      rules,
      [],
      [{ ...booking, status: "CANCELLED" }],
      new Date(first),
    ),
  ).toEqual([next, last]));
