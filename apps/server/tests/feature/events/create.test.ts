import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { eventSelect } from "@/routes/events/event-select";

import { post, signInAs } from "@tests/helpers";

const create = vi.mocked(prisma.event.create);
const findCategory = vi.mocked(prisma.category.findUnique);

const body = {
  name: "Concert Jazz",
  startDate: "2027-03-01T20:00:00+01:00",
  location: "Le Cargo",
  city: "Valence",
};

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ id: "evt_1", ...body } as never);
  findCategory.mockResolvedValue({ id: "cat_1" } as never);
});

describe("POST /events", () => {
  test("a signed-in user creates a published event they organize", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await post("/events", body, cookie);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "evt_1", ...body });
    expect(create).toHaveBeenCalledWith({
      data: { ...body, organizerId: id },
      select: eventSelect,
    });
  });

  test("every optional field is saved, with a known category", async () => {
    const { id, cookie } = await signInAs("user");
    const full = {
      ...body,
      description: "Soirée",
      categoryId: "cat_1",
      endDate: "2027-03-01T23:00:00+01:00",
      latitude: 44.93,
      longitude: 4.89,
      capacity: 200,
      priceCents: 1500,
      isAccessible: true,
      isKidFriendly: false,
    };

    const res = await post("/events", full, cookie);

    expect(res.status).toBe(201);
    expect(create.mock.calls[0]![0]!.data).toEqual({ ...full, organizerId: id });
  });

  test("organizerId and status cannot be chosen by the client", async () => {
    const { cookie } = await signInAs("user");

    const res = await post(
      "/events",
      { ...body, organizerId: "someone", status: "cancelled" },
      cookie,
    );

    expect(res.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  test.each([
    ["a missing name", { ...body, name: undefined }, "name"],
    ["a blank city", { ...body, city: " " }, "city"],
    ["a date without offset", { ...body, startDate: "2027-03-01T20:00:00" }, "startDate"],
    ["an end before the start", { ...body, endDate: "2027-03-01T19:00:00+01:00" }, "endDate"],
    ["a latitude without longitude", { ...body, latitude: 44.9 }, "longitude"],
    ["a zero capacity", { ...body, capacity: 0 }, "capacity"],
    ["a negative price", { ...body, priceCents: -1 }, "priceCents"],
    ["a capacity over 100,000", { ...body, capacity: 100_001 }, "capacity"],
    ["a price over 10,000 euros", { ...body, priceCents: 1_000_001 }, "priceCents"],
  ])("%s is rejected", async (_case, invalid, field) => {
    const { cookie } = await signInAs("user");

    const res = await post("/events", invalid, cookie);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ details: { [field]: [expect.any(String)] } });
    expect(create).not.toHaveBeenCalled();
  });

  test("an unknown category is rejected", async () => {
    const { cookie } = await signInAs("user");
    findCategory.mockResolvedValue(null);

    const res = await post("/events", { ...body, categoryId: "nope" }, cookie);

    expect(res.status).toBe(400);
    expect(create).not.toHaveBeenCalled();
  });

  test("a visitor without a session gets 401", async () => {
    const res = await post("/events", body);

    expect(res.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });
});
