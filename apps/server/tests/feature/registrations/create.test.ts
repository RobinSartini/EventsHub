import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";
import { registrationSelect } from "@/services/selects";

import { post, signInAs } from "@tests/helpers";

vi.mock("@/mail/registration-confirmation", () => ({
  sendRegistrationConfirmation: vi.fn(),
}));

const sendConfirmation = vi.mocked(sendRegistrationConfirmation);
const transaction = vi.mocked(prisma.$transaction);
const lockEvent = vi.mocked(prisma.$queryRaw);
const countTickets = vi.mocked(prisma.ticket.count);
const create = vi.mocked(prisma.ticket.create);
const countPaidTariffs = vi.mocked(prisma.tariff.count);

const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

function lockedEvent(
  event:
    | { status: string; capacity: number | null; startDate?: Date; priceCents?: number }
    | undefined,
) {
  lockEvent.mockResolvedValue(
    (event ? [{ startDate: tomorrow, priceCents: 0, ...event }] : []) as never,
  );
}

function ticketsTaken(seats: number, mine = 0) {
  countTickets.mockImplementation((async (args: { where: { userId?: string } }) =>
    args.where.userId ? mine : seats) as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  transaction.mockImplementation(((run: (tx: typeof prisma) => unknown) => run(prisma)) as never);
  lockedEvent({ status: "published", capacity: 2 });
  ticketsTaken(1);
  countPaidTariffs.mockResolvedValue(0);
  create.mockResolvedValue({ id: "reg_1", eventId: "evt_1" } as never);
  sendConfirmation.mockResolvedValue();
});

describe("POST /events/:id/registrations", () => {
  test("a signed-in user registers to a published event with a seat left", async () => {
    const { id, cookie } = await signInAs("user");

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: "reg_1", eventId: "evt_1" });
    expect(create).toHaveBeenCalledWith({
      data: { eventId: "evt_1", userId: id },
      select: registrationSelect,
    });
  });

  test("a confirmation email is sent after a successful registration", async () => {
    const { cookie } = await signInAs("user");

    await post("/events/evt_1/registrations", undefined, cookie);

    expect(sendConfirmation).toHaveBeenCalledWith({ id: "reg_1", eventId: "evt_1" });
  });

  test("a failed email does not cancel the registration", async () => {
    const { cookie } = await signInAs("user");
    const logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    sendConfirmation.mockRejectedValue(new Error("SMTP down"));

    const res = await post("/events/evt_1/registrations", undefined, cookie);
    await vi.waitFor(() => expect(logError).toHaveBeenCalled());

    expect(res.status).toBe(201);
    logError.mockRestore();
  });

  test("no email is sent when the registration fails", async () => {
    const { cookie } = await signInAs("user");
    ticketsTaken(2);

    await post("/events/evt_1/registrations", undefined, cookie);

    expect(sendConfirmation).not.toHaveBeenCalled();
  });

  test("the event row is locked inside the transaction before seats are counted", async () => {
    const { cookie } = await signInAs("user");

    await post("/events/evt_1/registrations", undefined, cookie);

    const [sql, eventId] = lockEvent.mock.calls[0]!;
    expect((sql as TemplateStringsArray).join("?")).toMatch(/FROM event WHERE id = \? FOR UPDATE/);
    expect(eventId).toBe("evt_1");
    expect(lockEvent.mock.invocationCallOrder[0]).toBeLessThan(
      countTickets.mock.invocationCallOrder[0]!,
    );
    expect(countTickets).toHaveBeenCalledWith({ where: { eventId: "evt_1" } });
  });

  test("a full event refuses the registration with 409", async () => {
    const { cookie } = await signInAs("user");
    ticketsTaken(2);

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event is full" });
    expect(create).not.toHaveBeenCalled();
  });

  test("an event without capacity always has a seat", async () => {
    const { cookie } = await signInAs("user");
    lockedEvent({ status: "published", capacity: null });
    ticketsTaken(5000);

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(201);
  });

  test("registering twice to the same event returns 409", async () => {
    const { id, cookie } = await signInAs("user");
    ticketsTaken(1, 1);

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Already registered" });
    expect(countTickets).toHaveBeenCalledWith({ where: { eventId: "evt_1", userId: id } });
    expect(create).not.toHaveBeenCalled();
  });

  test("a paid event refuses a free registration with 409", async () => {
    const { cookie } = await signInAs("user");
    lockedEvent({ status: "published", capacity: null, priceCents: 1500 });

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event requires payment" });
    expect(create).not.toHaveBeenCalled();
  });

  test("an event with a paid tariff refuses a free registration with 409", async () => {
    const { cookie } = await signInAs("user");
    countPaidTariffs.mockResolvedValue(1);

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(countPaidTariffs).toHaveBeenCalledWith({
      where: { eventId: "evt_1", priceCents: { gt: 0 } },
    });
    expect(create).not.toHaveBeenCalled();
  });

  test("a cancelled event refuses registrations with 409", async () => {
    const { cookie } = await signInAs("user");
    lockedEvent({ status: "cancelled", capacity: null });

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event is cancelled" });
    expect(create).not.toHaveBeenCalled();
  });

  test("an event that has already started refuses registrations with 409", async () => {
    const { cookie } = await signInAs("user");
    lockedEvent({ status: "published", capacity: null, startDate: new Date(Date.now() - 60_000) });

    const res = await post("/events/evt_1/registrations", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event has already started" });
    expect(create).not.toHaveBeenCalled();
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    lockedEvent(undefined);

    const res = await post("/events/unknown/registrations", undefined, cookie);

    expect(res.status).toBe(404);
    expect(create).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in to register", async () => {
    const res = await post("/events/evt_1/registrations", undefined);

    expect(res.status).toBe(401);
    expect(transaction).not.toHaveBeenCalled();
  });
});
