import prisma from "@EventsHub/db";
import { env } from "@EventsHub/env/server";

import type { StripeSecret } from "@/types/payment-methods";
import type {
  AvailableTariff,
  OrderCreateBody,
  OrderLine,
  StripePaymentIntent,
} from "@/types/orders";
import type { LockedEvent } from "@/types/registrations";

import { MAX_TICKETS_PER_EVENT } from "@/types/orders";
import { badRequest, conflict, notFound } from "@/errors";
import { paymentUnavailable, stripeRequest } from "@/lib/stripe";
import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";
import { usableCustomerId } from "@/services/payment-methods";
import { orderSelect, registrationSelect } from "@/services/selects";
import * as tariffService from "@/services/tariffs";

function assertOpen(event: { status: string; startDate: Date }) {
  if (event.status === "cancelled") {
    throw conflict("Event is cancelled");
  }
  if (event.startDate <= new Date()) {
    throw conflict("Event has already started");
  }
}

const ORDER_LIMIT = `At most ${MAX_TICKETS_PER_EVENT} tickets per event`;

function countSeats(lines: OrderLine[]) {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

function hasSeats(lines: OrderLine[], tariffs: AvailableTariff[], eventLeft: number | null) {
  const wanted = countSeats(lines);
  return (
    (eventLeft === null || wanted <= eventLeft) &&
    lines.every(({ tariffId, quantity }) => {
      const remaining = tariffs.find((tariff) => tariff.id === tariffId)?.remaining;
      return remaining === null || (remaining !== undefined && quantity <= remaining);
    })
  );
}

async function view(id: string) {
  return {
    ...(await prisma.order.findUniqueOrThrow({ where: { id }, select: orderSelect })),
    payment: null,
  };
}

async function startPayment(orderId: string, userId: string, totalCents: number) {
  const customerId = await usableCustomerId(userId);
  const [ephemeralKey, intent] = await Promise.all([
    stripeRequest<StripeSecret>("POST", "/ephemeral_keys", { customer: customerId }),
    stripeRequest<StripePaymentIntent>(
      "POST",
      "/payment_intents",
      {
        amount: String(totalCents),
        currency: "eur",
        customer: customerId,
        "payment_method_types[]": "card",
        "metadata[orderId]": orderId,
      },
      { "Idempotency-Key": `order-${orderId}` },
    ),
  ]);
  if (!ephemeralKey?.secret || !intent?.client_secret) {
    throw paymentUnavailable();
  }
  await prisma.order.update({ where: { id: orderId }, data: { paymentIntentId: intent.id } });
  return {
    publishableKey: env.STRIPE_PUBLISHABLE_KEY,
    customerId,
    customerEphemeralKeySecret: ephemeralKey.secret,
    paymentIntentClientSecret: intent.client_secret,
  };
}

async function issueTickets(id: string, eventId: string) {
  return prisma.$transaction(async (tx) => {
    const [event] = await tx.$queryRaw<LockedEvent[]>`
      SELECT status, capacity, "startDate", "priceCents" FROM event WHERE id = ${eventId} FOR UPDATE`;
    const order = await tx.order.findUniqueOrThrow({
      where: { id },
      select: { status: true, userId: true, items: { select: { tariffId: true, quantity: true } } },
    });
    if (order.status !== "pending") {
      return { issued: false };
    }
    if (!event || event.status === "cancelled") {
      return { issued: false, refusal: "Event is cancelled" };
    }
    const owned = await tx.ticket.count({ where: { eventId, userId: order.userId } });
    if (owned + countSeats(order.items) > MAX_TICKETS_PER_EVENT) {
      return { issued: false, refusal: ORDER_LIMIT };
    }
    const { tariffs, eventLeft } = await tariffService.available(
      tx,
      eventId,
      event.capacity,
      order.items.map((item) => item.tariffId),
    );
    if (!hasSeats(order.items, tariffs, eventLeft)) {
      return { issued: false, refusal: "Not enough seats left" };
    }
    await tx.ticket.createMany({
      data: order.items.flatMap(({ tariffId, quantity }) =>
        Array.from({ length: quantity }, () => ({
          eventId,
          userId: order.userId,
          tariffId,
          orderId: id,
        })),
      ),
    });
    await tx.order.update({ where: { id }, data: { status: "paid" } });
    return { issued: true };
  });
}

async function fulfil(id: string, eventId: string, paymentIntentId: string | null) {
  const { issued, refusal } = await issueTickets(id, eventId);
  if (refusal) {
    if (paymentIntentId) {
      await stripeRequest(
        "POST",
        "/refunds",
        { payment_intent: paymentIntentId },
        { "Idempotency-Key": `refund-${id}` },
      );
    }
    await prisma.order.update({ where: { id }, data: { status: "failed" } });
    throw conflict(paymentIntentId ? `${refusal}, payment refunded` : refusal);
  }
  if (issued) {
    const ticket = await prisma.ticket.findFirst({
      where: { orderId: id },
      select: registrationSelect,
    });
    if (ticket) {
      sendRegistrationConfirmation(ticket).catch((error: unknown) => {
        console.error("Order confirmation email failed:", error);
      });
    }
  }
}

export async function create(eventId: string, userId: string, { items }: OrderCreateBody) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { status: true, startDate: true, capacity: true, priceCents: true },
  });
  if (!event) {
    throw notFound("Event");
  }
  assertOpen(event);
  await tariffService.syncDefault(eventId, event.priceCents);
  const { tariffs, eventLeft } = await tariffService.available(
    prisma,
    eventId,
    event.capacity,
    items.map((item) => item.tariffId),
  );
  if (tariffs.length !== items.length) {
    throw badRequest("Invalid request body", { items: ["Unknown tariff for this event"] });
  }
  const owned = await prisma.ticket.count({ where: { eventId, userId } });
  if (owned + countSeats(items) > MAX_TICKETS_PER_EVENT) {
    throw conflict(ORDER_LIMIT);
  }
  if (!hasSeats(items, tariffs, eventLeft)) {
    throw conflict("Not enough seats left");
  }
  const lines = items.map(({ tariffId, quantity }) => {
    const tariff = tariffs.find((candidate) => candidate.id === tariffId)!;
    return { tariffId, quantity, name: tariff.name, unitPriceCents: tariff.priceCents };
  });
  const totalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  if (totalCents > 0 && !env.STRIPE_PUBLISHABLE_KEY) {
    throw paymentUnavailable();
  }
  const { id } = await prisma.order.create({
    data: { userId, eventId, totalCents, items: { create: lines } },
    select: { id: true },
  });
  if (totalCents === 0) {
    await fulfil(id, eventId, null);
    return view(id);
  }
  const payment = await startPayment(id, userId, totalCents);
  return { ...(await view(id)), payment };
}

async function isPaid(id: string, totalCents: number, paymentIntentId: string | null) {
  if (totalCents === 0) {
    return true;
  }
  const intent = paymentIntentId
    ? await stripeRequest<StripePaymentIntent>("GET", `/payment_intents/${paymentIntentId}`)
    : null;
  return (
    intent?.status === "succeeded" &&
    intent.amount === totalCents &&
    intent.currency === "eur" &&
    intent.metadata.orderId === id
  );
}

export async function confirm(id: string, userId: string) {
  const order = await prisma.order.findUnique({
    where: { id },
    select: { userId: true, eventId: true, status: true, totalCents: true, paymentIntentId: true },
  });
  if (!order || order.userId !== userId) {
    throw notFound("Order");
  }
  if (order.status === "failed") {
    throw conflict("Order has failed");
  }
  if (order.status === "pending") {
    if (!(await isPaid(id, order.totalCents, order.paymentIntentId))) {
      throw conflict("Payment not completed");
    }
    await fulfil(id, order.eventId, order.paymentIntentId);
  }
  return view(id);
}

const APP_CONFIRM_DELAY_MS = 10 * 60 * 1000;
const ABANDONED_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/** Confirms the orders whose payment succeeded but that the app never confirmed (closed, offline…). */
export async function confirmForgottenOrders(now = new Date()) {
  const orders = await prisma.order.findMany({
    where: {
      status: "pending",
      paymentIntentId: { not: null },
      createdAt: {
        gte: new Date(now.getTime() - ABANDONED_AFTER_MS),
        lte: new Date(now.getTime() - APP_CONFIRM_DELAY_MS),
      },
    },
    select: { id: true, eventId: true, totalCents: true, paymentIntentId: true },
  });
  for (const { id, eventId, totalCents, paymentIntentId } of orders) {
    try {
      if (await isPaid(id, totalCents, paymentIntentId)) {
        await fulfil(id, eventId, paymentIntentId);
      }
    } catch (error) {
      console.error(`Order ${id} could not be confirmed:`, error);
    }
  }
}
