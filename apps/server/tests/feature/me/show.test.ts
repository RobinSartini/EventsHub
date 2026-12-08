import prisma from "@EventsHub/db";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { profileSelect } from "@/services/selects";

import { get, json, signInAs } from "@tests/helpers";

const findUser = vi.mocked(prisma.user.findUnique);
const countTickets = vi.mocked(prisma.ticket.count);
const countFavorites = vi.mocked(prisma.favorite.count);
const countEvents = vi.mocked(prisma.event.count);

const now = new Date("2026-12-08T10:00:00.000Z");
const profile = {
  id: "usr_1",
  name: "Ada",
  email: "ada@example.com",
  emailVerified: false,
  image: null,
  role: "user",
  status: "active",
  city: "Valence",
  publicProfile: false,
  createdAt: now,
  updatedAt: now,
};

beforeEach(() => {
  vi.clearAllMocks();
  findUser.mockResolvedValue(profile as never);
  countTickets.mockResolvedValueOnce(14).mockResolvedValueOnce(3);
  countFavorites.mockResolvedValue(5);
  countEvents.mockResolvedValue(2);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("GET /me", () => {
  test("a signed-in user gets their profile with their stats", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await get("/me", cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({
      ...profile,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      stats: {
        outingsCount: 14,
        favoritesCount: 5,
        upcomingReservationsCount: 3,
        organizedEventsCount: 2,
      },
    });
    expect(findUser).toHaveBeenCalledWith({ where: { id }, select: profileSelect });
    expect(countFavorites).toHaveBeenCalledWith({ where: { userId: id } });
    expect(countEvents).toHaveBeenCalledWith({ where: { organizerId: id } });
  });

  test("tickets of published events are split into past outings and upcoming reservations", async () => {
    const { id, cookie } = await signInAs("user");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);

    await get("/me", cookie);

    expect(countTickets).toHaveBeenNthCalledWith(1, {
      where: { userId: id, event: { status: "published", startDate: { lt: now } } },
    });
    expect(countTickets).toHaveBeenNthCalledWith(2, {
      where: { userId: id, event: { status: "published", startDate: { gte: now } } },
    });
  });

  test("a session whose user no longer exists returns 401", async () => {
    const { cookie } = await signInAs("user");
    findUser.mockResolvedValue(null);

    const res = await get("/me", cookie);

    expect(res.status).toBe(401);
  });

  test("a visitor must be signed in", async () => {
    const res = await get("/me");

    expect(res.status).toBe(401);
    expect(findUser).not.toHaveBeenCalled();
  });
});
