import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchCityBounds } from "./city-bounds";

function answerWith(features: unknown[]) {
  const fetchMock = vi.fn((_url: string) =>
    Promise.resolve(new Response(JSON.stringify({ features }))),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const place = (properties: object) => ({
  geometry: { coordinates: [4.89, 44.93] },
  properties,
});

describe("fetchCityBounds", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cherche une ville en France", async () => {
    const fetchMock = answerWith([]);

    await fetchCityBounds("Valence", "pk.test");

    const params = new URL(fetchMock.mock.calls[0]?.[0] ?? "").searchParams;
    expect([params.get("q"), params.get("country")]).toEqual(["Valence", "fr"]);
  });

  it("renvoie le cadre de la ville trouvée", async () => {
    answerWith([place({ bbox: [4.85, 44.88, 4.97, 44.95] })]);

    expect(await fetchCityBounds("Valence", "pk.test")).toEqual([4.85, 44.88, 4.97, 44.95]);
  });

  it("entoure le point quand Mapbox ne donne pas de cadre", async () => {
    answerWith([place({})]);

    const [west, south, east, north] = (await fetchCityBounds("Valence", "pk.test")) ?? [];

    expect(west).toBeLessThan(4.89);
    expect(east).toBeGreaterThan(4.89);
    expect(south).toBeLessThan(44.93);
    expect(north).toBeGreaterThan(44.93);
  });

  it("ne renvoie rien quand la ville est introuvable", async () => {
    answerWith([]);

    expect(await fetchCityBounds("Zzzz", "pk.test")).toBeNull();
  });
});
