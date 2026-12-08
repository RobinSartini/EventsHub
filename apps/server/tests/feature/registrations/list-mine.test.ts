import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { registrationSelect } from "@/routes/registrations/registration-select";

import { get, json, signInAs } from "@tests/helpers";

const findMany = vi.mocked(prisma.ticket.findMany);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /me/registrations", () => {
  test("a user gets their own registrations, latest first, with their event", async () => {
    const { id, cookie } = await signInAs("user");
    findMany.mockResolvedValue([{ id: "reg_2" }, { id: "reg_1" }] as never);

    const res = await get("/me/registrations", cookie);

    expect(res.status).toBe(200);
    expect(await json<unknown[]>(res)).toEqual([{ id: "reg_2" }, { id: "reg_1" }]);
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      select: registrationSelect,
    });
  });

  test("a visitor without a session gets 401", async () => {
    const res = await get("/me/registrations");

    expect(res.status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });
});
