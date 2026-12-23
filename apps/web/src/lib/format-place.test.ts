import { describe, expect, it } from "vitest";

import { formatPlace } from "./format-place";

describe("formatPlace", () => {
  it("joint le lieu et la ville", () => {
    expect(formatPlace("Les Docks", "Valence")).toBe("Les Docks, Valence");
  });

  it("ne répète pas un lieu égal à la ville", () => {
    expect(formatPlace("Valence", "Valence")).toBe("Valence");
  });

  it("garde la partie connue, ou rien", () => {
    expect(formatPlace(undefined, "Valence")).toBe("Valence");
    expect(formatPlace(null, null)).toBeUndefined();
  });
});
