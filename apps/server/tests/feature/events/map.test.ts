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

  test("the search filters of the list apply to the map too", async () => {
    const res = await get(
      "/events/map?bbox=2.22,48.81,2.47,48.9&q=jazz&category=musique&from=2027-01-10&to=2027-01-12",
    );

    expect(res.status).toBe(200);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "published",
          AND: [expect.objectContaining({ OR: expect.any(Array) })],
          category: { is: { OR: [{ slug: "musique" }, { id: "musique" }] } },
          startDate: {
            gte: new Date("2027-01-10T00:00:00.000Z"),
            lte: new Date("2027-01-12T23:59:59.999Z"),
          },
          latitude: { gte: 48.81, lte: 48.9 },
          longitude: { gte: 2.22, lte: 2.47 },
        },
      }),
    );
  });

  test.each([
    ["from after to", "&from=2027-01-12&to=2027-01-10", "to"],
    ["a malformed date", "&from=10-01-2027", "from"],
    ["a search over 100 characters", `&q=${"a".repeat(101)}`, "q"],
    ["an empty category", "&category=", "category"],
  ])("a filter with %s is rejected", async (_case, search, field) => {
    const res = await get(`/events/map?bbox=2.22,48.81,2.47,48.9${search}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { [field]: [expect.any(String)] } });
    expect(findMany).not.toHaveBeenCalled();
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
