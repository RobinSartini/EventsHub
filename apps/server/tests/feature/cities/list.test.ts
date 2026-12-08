import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { get, json } from "@tests/helpers";

const findMany = vi.mocked(prisma.event.findMany);

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([{ city: "Lyon" }, { city: "Paris" }] as never);
});

describe("GET /cities", () => {
  test("a visitor gets each city with a published event once, sorted by name", async () => {
    const res = await get("/cities");

    expect(res.status).toBe(200);
    expect(await json<string[]>(res)).toEqual(["Lyon", "Paris"]);
    expect(findMany).toHaveBeenCalledWith({
      where: { status: "published" },
      distinct: ["city"],
      orderBy: { city: "asc" },
      select: { city: true },
    });
  });
});
