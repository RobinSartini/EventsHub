import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { del, signInAs } from "@tests/helpers";

const deleteMany = vi.mocked(prisma.favorite.deleteMany);

beforeEach(() => {
  vi.clearAllMocks();
  deleteMany.mockResolvedValue({ count: 1 });
});

describe("DELETE /me/favorites/:eventId", () => {
  test("a signed-in user removes an event from their own favorites only", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await del("/me/favorites/evt_1", cookie);

    expect(res.status).toBe(204);
    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: id, eventId: "evt_1" } });
  });

  test("removing a favorite that is not there has no effect", async () => {
    const { cookie } = await signInAs("user");
    deleteMany.mockResolvedValue({ count: 0 });

    const res = await del("/me/favorites/evt_1", cookie);

    expect(res.status).toBe(204);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await del("/me/favorites/evt_1");

    expect(res.status).toBe(401);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
