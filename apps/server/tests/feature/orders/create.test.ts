import prisma from "@EventsHub/db";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { post, signInAs } from "@tests/helpers";

import { mocks, order, resetMocks, stubStripe, stubTickets, tariff } from "./fixtures";

vi.mock("@/mail/registration-confirmation", () => ({
  sendRegistrationConfirmation: vi.fn().mockResolvedValue(undefined),
}));

const twoFull = { items: [{ tariffId: "t_full", quantity: 2 }] };

function paidStripe() {
  return stubStripe((url) =>
    url.endsWith("/ephemeral_keys")
      ? { secret: "ek_1" }
      : url.endsWith("/payment_intents")
        ? { id: "pi_1", client_secret: "pi_1_secret" }
        : { id: "cus_1" },
  );
}

beforeEach(() => {
  resetMocks();
  mocks.readOrder.mockResolvedValue(order() as never);
  vi.mocked(prisma.user.findUnique).mockResolvedValue({ stripeCustomerId: "cus_1" } as never);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /events/:id/orders", () => {
  test("a paid order waits for payment: no ticket, a PaymentIntent of the order total", async () => {
    const { id, cookie } = await signInAs("user");
    const fetchMock = paidStripe();

    const res = await post("/events/evt_1/orders", twoFull, cookie);

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({
      id: "ord_1",
      status: "pending",
      totalCents: 3000,
      payment: {
        customerId: "cus_1",
        customerEphemeralKeySecret: "ek_1",
        paymentIntentClientSecret: "pi_1_secret",
      },
    });
    expect(mocks.createOrder).toHaveBeenCalledWith({
      data: {
        userId: id,
        eventId: "evt_1",
        totalCents: 3000,
        items: {
          create: [{ tariffId: "t_full", quantity: 2, name: "Tarif t_full", unitPriceCents: 1500 }],
        },
      },
      select: { id: true },
    });
    const [, init] = fetchMock.mock.calls.find(([url]) => url.endsWith("/payment_intents"))!;
    const params = new URLSearchParams(init.body as string);
    expect(params.get("amount")).toBe("3000");
    expect(params.get("currency")).toBe("eur");
    expect(params.get("metadata[orderId]")).toBe("ord_1");
    expect(init.headers).toMatchObject({ "Idempotency-Key": "order-ord_1" });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: { paymentIntentId: "pi_1" },
    });
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("a free order is paid at once and its tickets are created, without Stripe", async () => {
    const { id, cookie } = await signInAs("user");
    mocks.findTariffs.mockResolvedValue([tariff("t_free", 0)] as never);
    mocks.readOrder.mockResolvedValue(
      order({
        userId: id,
        totalCents: 0,
        paymentIntentId: null,
        items: [{ tariffId: "t_free", name: "Tarif t_free", unitPriceCents: 0, quantity: 2 }],
      }) as never,
    );
    const fetchMock = paidStripe();

    const res = await post(
      "/events/evt_1/orders",
      { items: [{ tariffId: "t_free", quantity: 2 }] },
      cookie,
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ payment: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.createTickets).toHaveBeenCalledWith({
      data: [
        { eventId: "evt_1", userId: id, tariffId: "t_free", orderId: "ord_1" },
        { eventId: "evt_1", userId: id, tariffId: "t_free", orderId: "ord_1" },
      ],
    });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: { status: "paid" },
    });
  });

  test.each([
    ["more than 6 tickets", { items: [{ tariffId: "t_full", quantity: 7 }] }],
    [
      "more than 6 tickets across tariffs",
      {
        items: [
          { tariffId: "t_full", quantity: 4 },
          { tariffId: "t_reduced", quantity: 3 },
        ],
      },
    ],
    [
      "the same tariff twice",
      {
        items: [
          { tariffId: "t_full", quantity: 1 },
          { tariffId: "t_full", quantity: 1 },
        ],
      },
    ],
    ["no ticket", { items: [] }],
    ["a zero quantity", { items: [{ tariffId: "t_full", quantity: 0 }] }],
  ])("an order with %s is refused with 400", async (_, body) => {
    const { cookie } = await signInAs("user");

    const res = await post("/events/evt_1/orders", body, cookie);

    expect(res.status).toBe(400);
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  test("a tariff of another event is refused with 400", async () => {
    const { cookie } = await signInAs("user");
    mocks.findTariffs.mockResolvedValue([] as never);

    const res = await post("/events/evt_1/orders", twoFull, cookie);

    expect(res.status).toBe(400);
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  test("a sold-out tariff cannot be ordered", async () => {
    const { cookie } = await signInAs("user");
    mocks.findTariffs.mockResolvedValue([tariff("t_full", 1500, 10, 10)] as never);

    const res = await post("/events/evt_1/orders", twoFull, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Not enough seats left" });
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  test("an order larger than the seats the event has left is refused with 409", async () => {
    const { cookie } = await signInAs("user");
    stubTickets(99, 0);

    const res = await post("/events/evt_1/orders", twoFull, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Not enough seats left" });
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });

  test("tickets already held count towards the limit of 6 per event", async () => {
    const { cookie } = await signInAs("user");
    paidStripe();

    stubTickets(5, 5);
    const refused = await post("/events/evt_1/orders", twoFull, cookie);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ error: "At most 6 tickets per event" });
    expect(mocks.createOrder).not.toHaveBeenCalled();

    stubTickets(4, 4);
    expect((await post("/events/evt_1/orders", twoFull, cookie)).status).toBe(201);
  });

  test.each([
    ["cancelled", { status: "cancelled" }, "Event is cancelled"],
    ["already started", { startDate: new Date(Date.now() - 60_000) }, "Event has already started"],
  ])("a %s event refuses orders with 409", async (_, fields, error) => {
    const { cookie } = await signInAs("user");
    mocks.findEvent.mockResolvedValue({
      status: "published",
      startDate: new Date(Date.now() + 60_000),
      capacity: null,
      priceCents: 0,
      ...fields,
    } as never);

    const res = await post("/events/evt_1/orders", twoFull, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error });
  });

  test("an unknown event returns 404", async () => {
    const { cookie } = await signInAs("user");
    mocks.findEvent.mockResolvedValue(null);

    const res = await post("/events/unknown/orders", twoFull, cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor must be signed in to order", async () => {
    const res = await post("/events/evt_1/orders", twoFull);

    expect(res.status).toBe(401);
    expect(mocks.createOrder).not.toHaveBeenCalled();
  });
});
