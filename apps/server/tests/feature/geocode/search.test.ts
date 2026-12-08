import { afterEach, describe, expect, test, vi } from "vitest";

import type { GeocodeResult } from "@/types/geocode";

import { get, json, signInAs } from "@tests/helpers";

const cargo = {
  display_name: "Le Cargo, Rue Mozart, Valence, Drôme, France",
  lat: "44.9334",
  lon: "4.8924",
  address: { city: "Valence" },
};

function stubNominatim(response: () => Promise<Response>) {
  const fetchMock = vi.fn((_url: string, _init?: RequestInit) => response());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /geocode", () => {
  test("a signed-in user gets the addresses found by OpenStreetMap", async () => {
    const { cookie } = await signInAs("user");
    const village = {
      display_name: "Étoile",
      lat: "44.8",
      lon: "4.9",
      address: { village: "Étoile" },
    };
    const fetchMock = stubNominatim(async () => Response.json([cargo, village]));

    const res = await get("/geocode?q=Le%20Cargo%20Valence", cookie);

    expect(res.status).toBe(200);
    expect(await json<GeocodeResult[]>(res)).toEqual([
      { label: cargo.display_name, latitude: 44.9334, longitude: 4.8924, city: "Valence" },
      { label: "Étoile", latitude: 44.8, longitude: 4.9, city: "Étoile" },
    ]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      "https://nominatim.openstreetmap.org/search?q=Le+Cargo+Valence&format=jsonv2&addressdetails=1&limit=5",
    );
    expect(init?.headers).toMatchObject({ "User-Agent": "EventsHub" });
  });

  test("an address without a town gets a null city", async () => {
    const { cookie } = await signInAs("user");
    stubNominatim(async () => Response.json([{ ...cargo, address: undefined }]));

    const res = await get("/geocode?q=Cargo", cookie);

    expect((await json<GeocodeResult[]>(res))[0]!.city).toBeNull();
  });

  test.each([
    ["missing", ""],
    ["too short", "?q=ab"],
    ["too long", `?q=${"a".repeat(201)}`],
  ])("a query %s is rejected without calling OpenStreetMap", async (_case, search) => {
    const { cookie } = await signInAs("user");
    const fetchMock = stubNominatim(async () => Response.json([]));

    const res = await get(`/geocode${search}`, cookie);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { q: [expect.any(String)] } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([
    ["is unreachable", () => Promise.reject(new Error("network down"))],
    ["answers an error", async () => new Response("busy", { status: 503 })],
    ["answers something unexpected", async () => Response.json({ error: "nope" })],
  ])("OpenStreetMap that %s gives 502", async (_case, response) => {
    const { cookie } = await signInAs("user");
    stubNominatim(response);

    const res = await get("/geocode?q=Valence", cookie);

    expect(res.status).toBe(502);
  });

  test("a visitor without a session gets 401", async () => {
    const fetchMock = stubNominatim(async () => Response.json([]));

    const res = await get("/geocode?q=Valence");

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
