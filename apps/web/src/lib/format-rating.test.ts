import { describe, expect, it } from "vitest";

import { formatRating } from "./format-rating";

describe("formatRating", () => {
  it("affiche une note à une décimale, à la française", () => {
    expect(formatRating(4.8)).toBe("4,8");
    expect(formatRating(5)).toBe("5");
    expect(formatRating(4.25)).toBe("4,3");
  });
});
