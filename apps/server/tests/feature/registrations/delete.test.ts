import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { del, signInAs } from "@tests/helpers";

const findUnique = vi.mocked(prisma.ticket.findUnique);
const remove = vi.mocked(prisma.ticket.delete);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /registrations/:id", () => {
  test("a user unregisters, which frees their seat", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ userId: id } as never);

    const res = await del("/registrations/reg_1", cookie);

    expect(res.status).toBe(204);
    expect(remove).toHaveBeenCalledWith({ where: { id: "reg_1" } });
  });

  test("a paid ticket cannot be cancelled, since refunds are not handled yet", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ userId: id, order: { totalCents: 3000 } } as never);

    const res = await del("/registrations/reg_1", cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Paid tickets cannot be cancelled" });
    expect(remove).not.toHaveBeenCalled();
  });

  test("a ticket from a free order can be cancelled", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ userId: id, order: { totalCents: 0 } } as never);

    const res = await del("/registrations/reg_1", cookie);

    expect(res.status).toBe(204);
  });

  test("another user cannot delete the registration", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue({ userId: "someone-else" } as never);

    const res = await del("/registrations/reg_1", cookie);

    expect(res.status).toBe(403);
    expect(remove).not.toHaveBeenCalled();
  });

  test("an unknown registration returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await del("/registrations/unknown", cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await del("/registrations/reg_1");

    expect(res.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
