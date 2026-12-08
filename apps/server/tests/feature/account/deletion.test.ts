import prisma from "@EventsHub/db";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { post, signInAs, user } from "@tests/helpers";

const countTickets = vi.mocked(prisma.ticket.count);
const countEvents = vi.mocked(prisma.event.count);
const findUser = vi.mocked(prisma.user.findUnique);
const deleteUser = vi.mocked(prisma.user.delete);

function stubStripe(status = 200) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ deleted: true }, { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.clearAllMocks();
  countTickets.mockResolvedValue(0);
  countEvents.mockResolvedValue(0);
  findUser.mockResolvedValue({ stripeCustomerId: null } as never);
  deleteUser.mockResolvedValue({} as never);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("POST /me/deletion", () => {
  test("a user with nothing upcoming deletes their account with their password", async () => {
    const { id, cookie } = await signInAs("user");
    const fetchMock = stubStripe();

    const res = await post("/me/deletion", { password: user.password }, cookie);

    expect(res.status).toBe(204);
    expect(deleteUser).toHaveBeenCalledWith({ where: { id } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("only published events that are not finished block the deletion", async () => {
    const { id, cookie } = await signInAs("user");
    const now = new Date("2026-12-08T10:00:00.000Z");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    const notFinished = [{ startDate: { gte: now } }, { endDate: { gte: now } }];

    await post("/me/deletion", { password: user.password }, cookie);

    expect(countTickets).toHaveBeenCalledWith({
      where: { userId: id, event: { status: "published", OR: notFinished } },
    });
    expect(countEvents).toHaveBeenCalledWith({
      where: { organizerId: id, status: "published", OR: notFinished },
    });
  });

  test("tickets for an upcoming event refuse the deletion with 409", async () => {
    const { cookie } = await signInAs("user");
    countTickets.mockResolvedValue(1);

    const res = await post("/me/deletion", { password: user.password }, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "You have tickets for upcoming events" });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("organizing an upcoming event refuses the deletion with 409", async () => {
    const { cookie } = await signInAs("user");
    countEvents.mockResolvedValue(2);

    const res = await post("/me/deletion", { password: user.password }, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "You organize upcoming events" });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("the Stripe customer is deleted before the account", async () => {
    const { cookie } = await signInAs("user");
    findUser.mockResolvedValue({ stripeCustomerId: "cus_1" } as never);
    const fetchMock = stubStripe();

    const res = await post("/me/deletion", { password: user.password }, cookie);

    expect(res.status).toBe(204);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.stripe.com/v1/customers/cus_1");
    expect(init.method).toBe("DELETE");
    expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(
      deleteUser.mock.invocationCallOrder[0]!,
    );
  });

  test("Stripe being down returns 502 and keeps the account", async () => {
    const { cookie } = await signInAs("user");
    findUser.mockResolvedValue({ stripeCustomerId: "cus_1" } as never);
    stubStripe(500);

    const res = await post("/me/deletion", { password: user.password }, cookie);

    expect(res.status).toBe(502);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("a wrong password is refused with 400", async () => {
    const { cookie } = await signInAs("user");

    const res = await post("/me/deletion", { password: "wrongpassword" }, cookie);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "Invalid password" });
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("after 5 wrong passwords, even the right one is refused with 429 for 15 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const { cookie } = await signInAs("user");
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await post("/me/deletion", { password: "wrongpassword" }, cookie);
      expect(res.status).toBe(400);
    }

    const blocked = await post("/me/deletion", { password: user.password }, cookie);
    vi.setSystemTime(Date.now() + 15 * 60 * 1000);
    const allowed = await post("/me/deletion", { password: user.password }, cookie);

    expect(blocked.status).toBe(429);
    expect(allowed.status).toBe(204);
    expect(deleteUser).toHaveBeenCalledTimes(1);
  });

  test("a missing password is refused with 400", async () => {
    const { cookie } = await signInAs("user");

    const res = await post("/me/deletion", {}, cookie);

    expect(res.status).toBe(400);
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in", async () => {
    const res = await post("/me/deletion", { password: user.password });

    expect(res.status).toBe(401);
  });
});
