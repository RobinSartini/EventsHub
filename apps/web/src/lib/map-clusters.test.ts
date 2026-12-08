import { describe, expect, it } from "vitest";

import type { BoundingBox } from "./map-bounds";
import { createClusters, type Spot, spotsIn } from "./map-clusters";

const WORLD: BoundingBox = [-180, -85, 180, 85];
const cargo = (id: string) => ({ id, latitude: 44.933, longitude: 4.892 });
const lyon = { id: "lyon", latitude: 45.764, longitude: 4.836 };

type Pin = ReturnType<typeof cargo>;

const offsets = (spots: Spot<Pin>[]) =>
  spots.flatMap((spot) => (spot.kind === "single" ? [spot.offset.join(",")] : []));

describe("spotsIn", () => {
  it("regroupe les événements proches vus de loin", () => {
    const index = createClusters([cargo("a"), lyon]);

    expect(spotsIn(index, WORLD, 5)).toMatchObject([{ kind: "group", count: 2 }]);
  });

  it("place chaque événement à sa position une fois zoomé", () => {
    const index = createClusters([cargo("a"), lyon]);

    expect(
      spotsIn(index, WORLD, 12)
        .map((spot) => spot.key)
        .sort(),
    ).toEqual(["a", "lyon"]);
  });

  it("laisse un événement seul sur son point", () => {
    const index = createClusters([cargo("a"), lyon]);

    expect(offsets(spotsIn(index, WORLD, 12))).toEqual(["0,0", "0,0"]);
  });

  it("écarte les événements d'un même lieu au zoom maximal", () => {
    const index = createClusters([cargo("a"), cargo("b"), cargo("c")]);

    expect(new Set(offsets(spotsIn(index, WORLD, 18))).size).toBe(3);
  });

  it("sépare un groupe d'un même lieu au zoom proposé par le regroupement", () => {
    const index = createClusters([cargo("a"), cargo("b")]);
    const [group] = spotsIn(index, WORLD, 12);
    if (group?.kind !== "group") throw new Error("aucun groupe");
    const zoom = index.getClusterExpansionZoom(group.clusterId);

    expect(spotsIn(index, WORLD, zoom).every((spot) => spot.kind === "single")).toBe(true);
  });
});
