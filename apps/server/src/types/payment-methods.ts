import { z } from "zod";

export const paymentMethodParams = z.object({ id: z.string().min(1).max(255) });

export type StripeCard = {
  id: string;
  card: { brand: string; last4: string; exp_month: number; exp_year: number };
};

export type StripeList<T> = { data: T[] };

export type StripeCustomer = { id: string; deleted?: boolean };

export type StripeErrorBody = { error?: { code?: string; type?: string } };

export type StripePaymentMethod = { customer: string | null };

export type StripeSecret = { secret?: string; client_secret?: string };
