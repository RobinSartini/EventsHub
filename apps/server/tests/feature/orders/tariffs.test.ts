import { beforeEach, describe, expect, test } from "vitest";

import { get, json } from "@tests/helpers";

import { mocks, resetMocks, tariff } from "./fixtures";

beforeEach(resetMocks);

describe("GET /events/:id/tariffs", () => {
  test("a visitor sees the tariffs, cheapest first, with the seats each one has left", async () => {
    mocks.findEvent.mockResolvedValue({ capacity: 10, priceCents: 1500 } as never);
    mocks.countOtherTariffs.mockResolvedValue(2);
    mocks.countTickets.mockResolvedValue(8);
    mocks.findTariffs.mockResolvedValue([
      tariff("t_reduced", 800, 5, 4),
      tariff("t_full", 1500, null, 4),
    ] as never);

    const res = await get("/events/evt_1/tariffs");

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual([
      {
        id: "t_reduced",
        eventId: "evt_1",
        name: "Tarif t_reduced",
        description: null,
        priceCents: 800,
        remaining: 1,
      },
      {
        id: "t_full",
        eventId: "evt_1",
        name: "Tarif t_full",
        description: null,
        priceCents: 1500,
        remaining: 2,
      },
    ]);
    expect(mocks.findTariffs).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eventId: "evt_1" },
        orderBy: [{ priceCents: "asc" }, { name: "asc" }],
      }),
    );
    expect(mocks.upsertTariff).not.toHaveBeenCalled();
  });

  test("an event without its own tariffs gets a Standard tariff at its price", async () => {
    mocks.findEvent.mockResolvedValue({ capacity: null, priceCents: 1500 } as never);

    const res = await get("/events/evt_1/tariffs");

    expect(res.status).toBe(200);
    expect(mocks.upsertTariff).toHaveBeenCalledWith({
      where: { eventId_name: { eventId: "evt_1", name: "Standard" } },
      create: { eventId: "evt_1", name: "Standard", priceCents: 1500 },
      update: { priceCents: 1500 },
    });
    expect((await json<{ remaining: number | null }[]>(res))[0]!.remaining).toBeNull();
  });

  test("two first visits creating the Standard tariff at the same time both succeed", async () => {
    mocks.upsertTariff.mockRejectedValue(
      Object.assign(new Error("Unique constraint failed"), {
        name: "PrismaClientKnownRequestError",
        code: "P2002",
      }),
    );

    const res = await get("/events/evt_1/tariffs");

    expect(res.status).toBe(200);
  });

  test("a sold-out tariff has no seat left", async () => {
    mocks.findTariffs.mockResolvedValue([tariff("t_reduced", 800, 5, 5)] as never);

    const res = await get("/events/evt_1/tariffs");

    expect((await json<{ remaining: number | null }[]>(res))[0]!.remaining).toBe(0);
  });

  test("an unknown event returns 404", async () => {
    mocks.findEvent.mockResolvedValue(null);

    const res = await get("/events/unknown/tariffs");

    expect(res.status).toBe(404);
  });
});
