import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { Event } from "@/types/events";

import { get, json } from "@tests/helpers";

const findMany = vi.mocked(prisma.event.findMany);
const count = vi.mocked(prisma.event.count);

const paris = { lat: 48.8566, lng: 2.3522 };
const places = {
  versailles: { latitude: 48.8049, longitude: 2.1204 },
  saintDenis: { latitude: 48.9362, longitude: 2.3574 },
  lyon: { latitude: 45.764, longitude: 4.8357 },
  nowhere: { latitude: null, longitude: null },
};

function candidate(id: keyof typeof places, day: number) {
  return { id, ...places[id], startDate: new Date(Date.UTC(2027, 0, day)) };
}

function query(params: Record<string, string | number>) {
  return `/events?${new URLSearchParams(Object.entries(params).map(([k, v]): [string, string] => [k, String(v)]))}`;
}

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockImplementation((async (args: { where: { id?: { in: string[] } } }) =>
    args.where.id
      ? args.where.id.in.map((id) => ({ id, ...places[id as keyof typeof places] }))
      : [
          candidate("nowhere", 1),
          candidate("lyon", 2),
          candidate("saintDenis", 3),
          candidate("versailles", 4),
        ]) as never);
  count.mockResolvedValue(0);
});

describe("GET /events with filters", () => {
  test("accessible, kidFriendly and maxPriceCents filter the events and the total", async () => {
    const res = await get(query({ accessible: "true", kidFriendly: "true", maxPriceCents: 0 }));

    expect(res.status).toBe(200);
    const where = {
      status: "published",
      isAccessible: true,
      isKidFriendly: true,
      priceCents: { lte: 0 },
    };
    expect(findMany.mock.calls[0]![0]!.where).toEqual(where);
    expect(count).toHaveBeenCalledWith({ where });
  });

  test("accessible=false and kidFriendly=false do not filter", async () => {
    await get(query({ accessible: "false", kidFriendly: "false" }));

    expect(findMany.mock.calls[0]![0]!.where).toEqual({ status: "published" });
  });

  test("radius keeps the events within reach, sorted by date, and counts only them", async () => {
    const res = await get(query({ ...paris, radius: 20 }));

    expect(res.status).toBe(200);
    expect(res.headers.get("X-Total-Count")).toBe("2");
    const events = await json<Event[]>(res);
    expect(events.map((event) => event.id)).toEqual(["saintDenis", "versailles"]);
    expect(events[1]!.distanceKm).toBeCloseTo(17.8, 0);
  });

  test("radius combines with sort=distance", async () => {
    const res = await get(query({ ...paris, radius: 20, sort: "distance" }));

    expect((await json<Event[]>(res)).map((event) => event.id)).toEqual([
      "saintDenis",
      "versailles",
    ]);
  });

  test("radius applies before pagination", async () => {
    const res = await get(query({ ...paris, radius: 20, page: 2, pageSize: 1 }));

    expect((await json<Event[]>(res)).map((event) => event.id)).toEqual(["versailles"]);
    expect(res.headers.get("X-Total-Count")).toBe("2");
  });

  test("radius without a position is rejected", async () => {
    const res = await get(query({ radius: 10 }));

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { radius: [expect.any(String)] } });
  });

  test.each([0, 101])("a radius of %s km is rejected", async (radius) => {
    const res = await get(query({ ...paris, radius }));

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { radius: [expect.any(String)] } });
  });

  test("accessible other than true or false is rejected", async () => {
    const res = await get(query({ accessible: "yes" }));

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { accessible: [expect.any(String)] } });
  });

  test.each([-1, 1.5])("maxPriceCents=%s is rejected", async (maxPriceCents) => {
    const res = await get(query({ maxPriceCents }));

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { maxPriceCents: [expect.any(String)] } });
  });
});
