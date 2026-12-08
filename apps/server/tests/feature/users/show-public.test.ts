import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { publicProfileSelect } from "@/services/selects";

import { get, json, signInAs } from "@tests/helpers";

const findFirst = vi.mocked(prisma.user.findFirst);

const createdAt = new Date("2026-01-15T09:00:00.000Z");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /users/:id/public", () => {
  test("a signed-in user sees the public profile of an active user who made it public", async () => {
    const { cookie } = await signInAs("user");
    findFirst.mockResolvedValue({
      id: "usr_2",
      name: "Grace",
      image: null,
      city: "Lyon",
      createdAt,
    } as never);

    const res = await get("/users/usr_2/public", cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({
      id: "usr_2",
      name: "Grace",
      image: null,
      city: "Lyon",
      createdAt: createdAt.toISOString(),
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: "usr_2", status: "active", publicProfile: true },
      select: publicProfileSelect,
    });
  });

  test("a missing, suspended or private profile gives the same 404", async () => {
    const { cookie } = await signInAs("user");
    findFirst.mockResolvedValue(null);

    const res = await get("/users/usr_2/public", cookie);

    expect(res.status).toBe(404);
    expect(await json(res)).toMatchObject({ error: "Profile not found" });
  });

  test("the public profile exposes neither email nor role", () => {
    expect(Object.keys(publicProfileSelect)).toEqual(["id", "name", "image", "city", "createdAt"]);
  });

  test("a visitor must be signed in", async () => {
    const res = await get("/users/usr_2/public");

    expect(res.status).toBe(401);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
