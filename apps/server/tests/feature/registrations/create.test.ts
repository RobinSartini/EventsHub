import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { registrationSelect } from "@/routes/registrations/registration-select";

import { post, signInAs } from "@tests/helpers";

const findEvent = vi.mocked(prisma.event.findUnique);
const create = vi.mocked(prisma.ticket.create);

beforeEach(() => {
  vi.clearAllMocks();
  findEvent.mockResolvedValue({ status: "published" } as never);
  create.mockResolvedValue({ id: "reg_1", eventId: "evt_1" } as never);
});

describe("POST /events/:id/registrations", () => {
  test("a signed-in user registers to a published event", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "reg_1", eventId: "evt_1" });
    expect(create).toHaveBeenCalledWith({
      data: { eventId: "evt_1", userId: id },
      select: registrationSelect,
    });
  });

  test("a cancelled event refuses registrations with 409", async () => {
    const { cookie } = await signInAs("user");
    findEvent.mockResolvedValue({ status: "cancelled" } as never);

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(create).not.toHaveBeenCalled();
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    findEvent.mockResolvedValue(null);

    const res = await post("/events/unknown/registrations", undefined, cookie);

    expect(res.status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in to register", async () => {
    const res = await post("/events/evt_1/registrations", undefined);

    expect(res.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
  });
});
