import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";

import { confirmForgottenOrders } from "@/services/orders";

import { post, signInAs } from "@tests/helpers";

import { mocks, order, resetMocks, stubStripe, stubTickets, tariff } from "./fixtures";

vi.mock("@/mail/registration-confirmation", () => ({
  sendRegistrationConfirmation: vi.fn().mockResolvedValue(undefined),
}));

const sendConfirmation = vi.mocked(sendRegistrationConfirmation);

const succeeded = {
  id: "pi_1",
  status: "succeeded",
  amount: 3000,
  currency: "eur",
  metadata: { orderId: "ord_1" },
};

async function pendingOrder(fields: Record<string, unknown> = {}) {
  const session = await signInAs("user");
  const stored = order({ userId: session.id, ...fields });
  mocks.findOrder.mockResolvedValue(stored as never);
  mocks.readOrder.mockResolvedValue(stored as never);
  return session;
}

beforeEach(resetMocks);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("POST /orders/:id/confirm", () => {
  test("a succeeded payment creates the tickets and marks the order paid", async () => {
    const { id, cookie } = await pendingOrder();
    const fetchMock = stubStripe(() => succeeded);
    mocks.findTicket.mockResolvedValue({ id: "tkt_1", userId: id } as never);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/payment_intents\/pi_1$/);
    expect(mocks.createTickets).toHaveBeenCalledWith({
      data: [
        { eventId: "evt_1", userId: id, tariffId: "t_full", orderId: "ord_1" },
        { eventId: "evt_1", userId: id, tariffId: "t_full", orderId: "ord_1" },
      ],
    });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: { status: "paid" },
    });
    expect(sendConfirmation).toHaveBeenCalledTimes(1);
  });

  test("the event row is locked before the seats are counted", async () => {
    const { cookie } = await pendingOrder();
    stubStripe(() => succeeded);

    await post("/orders/ord_1/confirm", undefined, cookie);

    const [sql] = mocks.lockEvent.mock.calls[0]!;
    expect((sql as TemplateStringsArray).join("?")).toMatch(/FROM event WHERE id = \? FOR UPDATE/);
    expect(mocks.lockEvent.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.countTickets.mock.invocationCallOrder[0]!,
    );
  });

  test.each([
    ["a refused or unfinished payment", { status: "requires_payment_method" }],
    ["a payment of another amount", { amount: 100 }],
    ["a payment in another currency", { currency: "usd" }],
    ["a payment for another order", { metadata: { orderId: "ord_2" } }],
  ])("%s creates no ticket and returns 409", async (_, fields) => {
    const { cookie } = await pendingOrder();
    stubStripe(() => ({ ...succeeded, ...fields }));

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Payment not completed" });
    expect(mocks.createTickets).not.toHaveBeenCalled();
    expect(mocks.updateOrder).not.toHaveBeenCalled();
  });

  test("a paid order is returned again without a new ticket or a Stripe call", async () => {
    const { cookie } = await pendingOrder({ status: "paid" });
    const fetchMock = stubStripe(() => succeeded);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "paid", payment: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("a confirmation that finds the order already paid once the event is locked creates no ticket", async () => {
    const { cookie } = await pendingOrder();
    mocks.readOrder.mockResolvedValue(order({ status: "paid" }) as never);
    stubStripe(() => succeeded);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(200);
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("seats gone during the payment: refunded, order failed, 409", async () => {
    const { cookie } = await pendingOrder();
    mocks.findTariffs.mockResolvedValue([tariff("t_full", 1500, 10, 9)] as never);
    const fetchMock = stubStripe(() => succeeded);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Not enough seats left, payment refunded" });
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toMatch(/\/refunds$/);
    expect(new URLSearchParams(init.body as string).get("payment_intent")).toBe("pi_1");
    expect(init.headers).toMatchObject({ "Idempotency-Key": "refund-ord_1" });
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: { status: "failed" },
    });
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("an event cancelled during the payment is refunded too", async () => {
    const { cookie } = await pendingOrder();
    mocks.lockEvent.mockResolvedValue([{ status: "cancelled", capacity: null }] as never);
    stubStripe(() => succeeded);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event is cancelled, payment refunded" });
  });

  test("the limit of 6 tickets reached by another order during the payment is refunded", async () => {
    const { cookie } = await pendingOrder();
    stubTickets(5, 5);
    const fetchMock = stubStripe(() => succeeded);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      error: "At most 6 tickets per event, payment refunded",
    });
    expect(fetchMock.mock.calls[1]![0]).toMatch(/\/refunds$/);
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("a failed order cannot be confirmed", async () => {
    const { cookie } = await pendingOrder({ status: "failed" });

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(409);
  });

  test("another user's order is not found", async () => {
    const { cookie } = await signInAs("user");
    mocks.findOrder.mockResolvedValue(order({ userId: "someone-else" }) as never);

    const res = await post("/orders/ord_1/confirm", undefined, cookie);

    expect(res.status).toBe(404);
    expect(mocks.createTickets).not.toHaveBeenCalled();
  });

  test("a visitor must be signed in", async () => {
    const res = await post("/orders/ord_1/confirm", undefined);

    expect(res.status).toBe(401);
  });
});

describe("orders paid but never confirmed by the app", () => {
  const now = new Date("2027-01-14T20:00:00Z");

  test("only recent pending orders with a payment are checked, once the app had time to confirm", async () => {
    mocks.findOrders.mockResolvedValue([]);

    await confirmForgottenOrders(now);

    expect(mocks.findOrders).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "pending",
          paymentIntentId: { not: null },
          createdAt: {
            gte: new Date("2027-01-07T20:00:00Z"),
            lte: new Date("2027-01-14T19:50:00Z"),
          },
        },
      }),
    );
  });

  test("an unpaid order stays pending and does not stop the paid one after it", async () => {
    mocks.findOrders.mockResolvedValue([
      order({ id: "ord_0", paymentIntentId: "pi_0" }),
      order(),
    ] as never);
    mocks.readOrder.mockResolvedValue(order() as never);
    stubStripe((url) =>
      url.endsWith("/pi_0") ? { ...succeeded, status: "requires_payment_method" } : succeeded,
    );

    await confirmForgottenOrders(now);

    expect(mocks.updateOrder).toHaveBeenCalledTimes(1);
    expect(mocks.updateOrder).toHaveBeenCalledWith({
      where: { id: "ord_1" },
      data: { status: "paid" },
    });
  });

  test("an order that cannot be fulfilled is refunded and does not stop the next one", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.findOrders.mockResolvedValue([order(), order()] as never);
    mocks.readOrder.mockResolvedValue(order() as never);
    mocks.lockEvent.mockResolvedValueOnce([{ status: "cancelled", capacity: null }] as never);
    stubStripe(() => succeeded);

    await confirmForgottenOrders(now);

    expect(mocks.updateOrder.mock.calls.map(([args]) => args.data)).toEqual([
      { status: "failed" },
      { status: "paid" },
    ]);
    log.mockRestore();
  });
});
