import { env } from "@EventsHub/env/server";

import type { StripeErrorBody } from "@/types/payment-methods";

import { ApiError } from "@/errors";

const STRIPE_URL = "https://api.stripe.com/v1";
export const STRIPE_API_VERSION = "2024-06-20";

export const paymentUnavailable = () => new ApiError(502, "Payment service unavailable");

export async function stripeRequest<T>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Record<string, string> = {},
  headers: Record<string, string> = {},
) {
  if (!env.STRIPE_SECRET_KEY) {
    throw paymentUnavailable();
  }
  const query = new URLSearchParams(params).toString();
  const res = await fetch(`${STRIPE_URL}${path}${method === "GET" && query ? `?${query}` : ""}`, {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Stripe-Version": STRIPE_API_VERSION,
      ...(method === "POST" && { "Content-Type": "application/x-www-form-urlencoded" }),
      ...headers,
    },
    ...(method === "POST" && { body: query }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  if (res?.status === 404) {
    return null;
  }
  if (!res?.ok) {
    const body = (await res?.json().catch(() => undefined)) as StripeErrorBody | undefined;
    console.error(
      `Stripe ${method} ${path} failed:`,
      res?.status ?? "no response",
      body?.error?.code ?? body?.error?.type ?? "",
    );
    throw paymentUnavailable();
  }
  return (await res.json()) as T;
}
