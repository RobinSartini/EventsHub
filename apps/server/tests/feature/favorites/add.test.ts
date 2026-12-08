import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { post, signInAs } from "@tests/helpers";

const findUnique = vi.mocked(prisma.event.findUnique);
const upsert = vi.mocked(prisma.favorite.upsert);

beforeEach(() => {
  vi.clearAllMocks();
  findUnique.mockResolvedValue({ id: "evt_1" } as never);
});

describe("POST /me/favorites/:eventId", () => {
  test("a signed-in user adds an event to their own favorites", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await post("/me/favorites/evt_1", undefined, cookie);

    expect(res.status).toBe(204);
    expect(upsert).toHaveBeenCalledWith({
      where: { userId_eventId: { userId: id, eventId: "evt_1" } },
      create: { userId: id, eventId: "evt_1" },
      update: {},
    });
  });

  test("adding the same favorite twice has no effect", async () => {
    const { cookie } = await signInAs("user");

    expect((await post("/me/favorites/evt_1", undefined, cookie)).status).toBe(204);
    expect((await post("/me/favorites/evt_1", undefined, cookie)).status).toBe(204);
    expect(upsert.mock.calls[1]![0]!.update).toEqual({});
  });

  test("two simultaneous adds of the same favorite both answer 204", async () => {
    const { cookie } = await signInAs("user");
    upsert.mockRejectedValueOnce(
      Object.assign(new Error("Unique constraint failed"), {
        name: "PrismaClientKnownRequestError",
        code: "P2002",
      }),
    );

    const res = await post("/me/favorites/evt_1", undefined, cookie);

    expect(res.status).toBe(204);
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await post("/me/favorites/unknown", undefined, cookie);

    expect(res.status).toBe(404);
    expect(upsert).not.toHaveBeenCalled();
  });

  test("a visitor without a session gets 401", async () => {
    const res = await post("/me/favorites/evt_1", undefined);

    expect(res.status).toBe(401);
    expect(upsert).not.toHaveBeenCalled();
  });
});
