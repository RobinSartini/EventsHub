import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { notificationPreferencesSelect } from "@/services/selects";

import { get, json, patch, signInAs } from "@tests/helpers";

const findUser = vi.mocked(prisma.user.findUnique);
const updateUser = vi.mocked(prisma.user.update);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /me/notification-preferences", () => {
  test("a signed-in user gets their notification preferences", async () => {
    const { id, cookie } = await signInAs("user");
    findUser.mockResolvedValue({ reminderDayBefore: true } as never);

    const res = await get("/me/notification-preferences", cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ reminderDayBefore: true });
    expect(findUser).toHaveBeenCalledWith({
      where: { id },
      select: notificationPreferencesSelect,
    });
  });

  test("a visitor must be signed in", async () => {
    const res = await get("/me/notification-preferences");

    expect(res.status).toBe(401);
  });
});

describe("PATCH /me/notification-preferences", () => {
  test("a signed-in user turns the day-before reminder off", async () => {
    const { id, cookie } = await signInAs("user");
    updateUser.mockResolvedValue({ reminderDayBefore: false } as never);

    const res = await patch("/me/notification-preferences", { reminderDayBefore: false }, cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({ reminderDayBefore: false });
    expect(updateUser).toHaveBeenCalledWith({
      where: { id },
      data: { reminderDayBefore: false },
      select: notificationPreferencesSelect,
    });
  });

  test.each([
    ["an empty body", {}],
    ["an unknown field", { reminderWeekBefore: true }],
    ["a non-boolean value", { reminderDayBefore: "no" }],
  ])("%s is refused with 400", async (_, body) => {
    const { cookie } = await signInAs("user");

    const res = await patch("/me/notification-preferences", body, cookie);

    expect(res.status).toBe(400);
    expect(updateUser).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in", async () => {
    const res = await patch("/me/notification-preferences", { reminderDayBefore: false });

    expect(res.status).toBe(401);
  });
});
