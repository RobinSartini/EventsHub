import { describe, expect, test } from "vitest";

import { remainingSeats } from "@/routes/registrations/seats";

describe("remainingSeats", () => {
  test("remaining seats are the capacity minus the registrations", () => {
    expect(remainingSeats(200, 0)).toBe(200);
    expect(remainingSeats(200, 199)).toBe(1);
    expect(remainingSeats(200, 200)).toBe(0);
  });

  test("never goes below zero, even if the capacity was lowered", () => {
    expect(remainingSeats(10, 12)).toBe(0);
  });

  test("an unlimited event has no remaining seat count", () => {
    expect(remainingSeats(null, 42)).toBeNull();
  });
});
