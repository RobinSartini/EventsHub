import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { eventSelect } from "@/routes/events/event-select";

import { get, post, signInAs } from "@tests/helpers";

const findUnique = vi.mocked(prisma.event.findUnique);
const update = vi.mocked(prisma.event.update);

beforeEach(() => {
  vi.clearAllMocks();
  update.mockResolvedValue({ id: "evt_1", status: "cancelled" } as never);
});

describe("POST /events/:id/cancel", () => {
  test("the organizer cancels their event, which is then shown as cancelled", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ organizerId: id } as never);

    const res = await post("/events/evt_1/cancel", undefined, cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "evt_1", status: "cancelled" });
    expect(update).toHaveBeenCalledWith({
      where: { id: "evt_1" },
      data: { status: "cancelled" },
      select: eventSelect,
    });
  });

  test("another user gets 403 and the event stays published", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ organizerId: "someone-else" } as never);

    const res = await post("/events/evt_1/cancel", undefined, cookie);

    expect(res.status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await post("/events/unknown/cancel", undefined, cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await post("/events/evt_1/cancel", undefined);

    expect(res.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });

  test("the public event detail still needs no session", async () => {
    findUnique.mockResolvedValue({ id: "evt_1", status: "cancelled" } as never);

    const res = await get("/events/evt_1");

    expect(res.status).toBe(200);
  });
});
