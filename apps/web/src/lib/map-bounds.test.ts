import { describe, expect, it } from "vitest";

import { toBbox } from "./map-bounds";

describe("toBbox", () => {
  it("écrit la zone dans l'ordre minLng,minLat,maxLng,maxLat attendu par l'API", () => {
    expect(toBbox([4.8, 44.9, 5, 45])).toBe("4.8,44.9,5,45");
  });

  it("élargit la zone au centième de degré pour réutiliser la même requête", () => {
    expect(toBbox([4.8123, 44.9187, 5.0011, 45.0049])).toBe("4.81,44.91,5.01,45.01");
  });

  it("ramène les latitudes dans les bornes de l'API", () => {
    expect(toBbox([4.8, -95, 5, 95])).toBe("4.8,-90,5,90");
  });

  it("prend toutes les longitudes quand la zone traverse l'antiméridien", () => {
    expect(toBbox([170, -10, 190, 10])).toBe("-180,-10,180,10");
  });
});
