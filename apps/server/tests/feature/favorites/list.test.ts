import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { eventSelect } from "@/routes/events/event-select";

import { get, json, signInAs } from "@tests/helpers";

const findMany = vi.mocked(prisma.favorite.findMany);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /me/favorites", () => {
  test("a signed-in user gets their own favorite events, last added first", async () => {
    const { id, cookie } = await signInAs("user");
    findMany.mockResolvedValue([
      { event: { id: "evt_2", name: "Expo" } },
      { event: { id: "evt_1", name: "Concert" } },
    ] as never);

    const res = await get("/me/favorites", cookie);

    expect(res.status).toBe(200);
    expect(await json<unknown[]>(res)).toEqual([
      { id: "evt_2", name: "Expo" },
      { id: "evt_1", name: "Concert" },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      select: { event: { select: eventSelect } },
    });
  });

  test("a user without favorites gets an empty list", async () => {
    const { cookie } = await signInAs("user");
    findMany.mockResolvedValue([]);

    const res = await get("/me/favorites", cookie);

    expect(res.status).toBe(200);
    expect(await json<unknown[]>(res)).toEqual([]);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await get("/me/favorites");

    expect(res.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });
});
