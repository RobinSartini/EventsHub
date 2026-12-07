import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { eventSelect } from "@/routes/events/event-select";

import { get, json } from "@tests/helpers";

const findMany = vi.mocked(prisma.event.findMany);
const findUnique = vi.mocked(prisma.event.findUnique);

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([{ id: "evt_1", name: "Concert" }] as never);
});

describe("GET /events/map", () => {
  test("a visitor gets the published events inside the box, by date, at most 500", async () => {
    const res = await get("/events/map?bbox=2.22,48.81,2.47,48.9");

    expect(res.status).toBe(200);
    expect(await json<unknown[]>(res)).toEqual([{ id: "evt_1", name: "Concert" }]);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        status: "published",
        latitude: { gte: 48.81, lte: 48.9 },
        longitude: { gte: 2.22, lte: 2.47 },
      },
      orderBy: [{ startDate: "asc" }, { id: "asc" }],
      take: 500,
      select: eventSelect,
    });
  });

  test("the route is not taken for an event id", async () => {
    const res = await get("/events/map");

    expect(res.status).toBe(400);
    expect(findUnique).not.toHaveBeenCalled();
  });

  test.each([
    ["missing", ""],
    ["three numbers", "?bbox=1,2,3"],
    ["a word", "?bbox=a,48,2,49"],
    ["an empty part", "?bbox=1,,2,49"],
    ["a latitude out of range", "?bbox=1,-91,2,49"],
    ["min above max", "?bbox=3,48,2,49"],
  ])("a bbox %s is rejected", async (_case, search) => {
    const res = await get(`/events/map${search}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { bbox: [expect.any(String)] } });
    expect(findMany).not.toHaveBeenCalled();
  });
});
