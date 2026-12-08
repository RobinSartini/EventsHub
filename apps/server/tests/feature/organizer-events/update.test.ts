import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { eventSelect } from "@/routes/events/event-select";

import { patch, signInAs } from "@tests/helpers";

const findUnique = vi.mocked(prisma.event.findUnique);
const update = vi.mocked(prisma.event.update);
const findCategory = vi.mocked(prisma.category.findUnique);

function existing(organizerId: string) {
  return {
    organizerId,
    startDate: new Date("2027-03-01T19:00:00Z"),
    endDate: new Date("2027-03-01T22:00:00Z"),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  update.mockResolvedValue({ id: "evt_1", name: "Nouveau nom" } as never);
});

describe("PATCH /events/:id", () => {
  test("the organizer updates their event", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(existing(id) as never);

    const res = await patch("/events/evt_1", { name: "Nouveau nom", capacity: 50 }, cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: "evt_1", name: "Nouveau nom" });
    expect(update).toHaveBeenCalledWith({
      where: { id: "evt_1" },
      data: { name: "Nouveau nom", capacity: 50 },
      select: eventSelect,
    });
  });

  test("another user gets 403 and the event is untouched", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(existing("someone-else") as never);

    const res = await patch("/events/evt_1", { name: "Piraté" }, cookie);

    expect(res.status).toBe(403);
    expect(update).not.toHaveBeenCalled();
  });

  test("the status cannot be changed here", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(existing(id) as never);

    const res = await patch("/events/evt_1", { status: "cancelled" }, cookie);

    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  test("an end before the current start is rejected", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(existing(id) as never);

    const res = await patch("/events/evt_1", { endDate: "2027-03-01T18:00:00Z" }, cookie);

    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  test("an unknown category is rejected", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(existing(id) as never);
    findCategory.mockResolvedValue(null);

    const res = await patch("/events/evt_1", { categoryId: "nope" }, cookie);

    expect(res.status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });

  test("an empty body is rejected", async () => {
    const { cookie } = await signInAs("user");

    const res = await patch("/events/evt_1", {}, cookie);

    expect(res.status).toBe(400);
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await patch("/events/unknown", { name: "X" }, cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await patch("/events/evt_1", { name: "X" });

    expect(res.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
