import prisma from "@EventsHub/db";
import { env } from "@EventsHub/env/server";

import type {
  StripeCard,
  StripeCustomer,
  StripeList,
  StripePaymentMethod,
  StripeSecret,
} from "@/types/payment-methods";

import { notFound, unauthorized } from "@/errors";
import { paymentUnavailable, stripeRequest } from "@/lib/stripe";

async function findCustomerId(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!user) {
    throw unauthorized();
  }
  return user.stripeCustomerId;
}

async function createCustomer(userId: string, replacedId: string | null) {
  const customer = await stripeRequest<StripeCustomer>(
    "POST",
    "/customers",
    { "metadata[userId]": userId },
    { "Idempotency-Key": replacedId ? `customer-${userId}-${replacedId}` : `customer-${userId}` },
  );
  if (!customer) {
    throw paymentUnavailable();
  }
  await prisma.user.update({ where: { id: userId }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

export async function usableCustomerId(userId: string) {
  const customerId = await findCustomerId(userId);
  if (customerId) {
    const customer = await stripeRequest<StripeCustomer>("GET", `/customers/${customerId}`);
    if (customer && !customer.deleted) {
      return customerId;
    }
  }
  return createCustomer(userId, customerId);
}

export async function list(userId: string) {
  const customerId = await findCustomerId(userId);
  if (!customerId) {
    return [];
  }
  const cards = await stripeRequest<StripeList<StripeCard>>(
    "GET",
    `/customers/${customerId}/payment_methods`,
    { type: "card", limit: "100" },
  );
  return (cards?.data ?? []).map(({ id, card }) => ({
    id,
    brand: card.brand,
    last4: card.last4,
    expMonth: card.exp_month,
    expYear: card.exp_year,
  }));
}

export async function setup(userId: string) {
  if (!env.STRIPE_PUBLISHABLE_KEY) {
    throw paymentUnavailable();
  }
  const customerId = await usableCustomerId(userId);
  const [ephemeralKey, setupIntent] = await Promise.all([
    stripeRequest<StripeSecret>("POST", "/ephemeral_keys", { customer: customerId }),
    stripeRequest<StripeSecret>("POST", "/setup_intents", {
      customer: customerId,
      "payment_method_types[]": "card",
    }),
  ]);
  if (!ephemeralKey?.secret || !setupIntent?.client_secret) {
    throw paymentUnavailable();
  }
  return {
    publishableKey: env.STRIPE_PUBLISHABLE_KEY,
    customerId,
    customerEphemeralKeySecret: ephemeralKey.secret,
    setupIntentClientSecret: setupIntent.client_secret,
  };
}

export async function remove(userId: string, id: string) {
  const customerId = await findCustomerId(userId);
  const paymentMethod = customerId
    ? await stripeRequest<StripePaymentMethod>("GET", `/payment_methods/${encodeURIComponent(id)}`)
    : null;
  if (!paymentMethod || paymentMethod.customer !== customerId) {
    throw notFound("Payment method");
  }
  await stripeRequest("POST", `/payment_methods/${encodeURIComponent(id)}/detach`);
}
