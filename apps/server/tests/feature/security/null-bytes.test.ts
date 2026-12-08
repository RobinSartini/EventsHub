import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { get, post } from "@tests/helpers";

const findMany = vi.mocked(prisma.event.findMany);
const count = vi.mocked(prisma.event.count);

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([]);
  count.mockResolvedValue(0);
});

describe("null bytes", () => {
  test("a null byte in the query string is rejected with 400", async () => {
    const res = await get("/events?q=jazz%00");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ status: 400, error: "Null bytes are not allowed" });
    expect(findMany).not.toHaveBeenCalled();
  });

  test("a null byte in a JSON body is rejected with 400", async () => {
    const res = await post("/events", { name: "Concert\u0000", city: "Valence" });

    expect(res.status).toBe(400);
    expect(prisma.category.findUnique).not.toHaveBeenCalled();
  });

  test("a request without null bytes goes through", async () => {
    const res = await get("/events?q=jazz");

    expect(res.status).toBe(200);
  });
});
