import { z } from "zod";

export const MAX_TICKETS_PER_ORDER = 6;

export const orderCreateBody = z.object({
  items: z
    .array(
      z.object({
        tariffId: z.string().min(1).max(255),
        quantity: z.number().int().min(1).max(MAX_TICKETS_PER_ORDER),
      }),
    )
    .min(1)
    .max(MAX_TICKETS_PER_ORDER)
    .refine((items) => new Set(items.map((item) => item.tariffId)).size === items.length, {
      message: "Each tariff can only appear once",
    })
    .refine(
      (items) => items.reduce((sum, item) => sum + item.quantity, 0) <= MAX_TICKETS_PER_ORDER,
      { message: `At most ${MAX_TICKETS_PER_ORDER} tickets per order` },
    ),
});

export type OrderCreateBody = z.infer<typeof orderCreateBody>;

export type OrderLine = { tariffId: string; quantity: number };

export type AvailableTariff = {
  id: string;
  name: string;
  priceCents: number;
  remaining: number | null;
};

export type StripePaymentIntent = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  client_secret?: string;
  metadata: Record<string, string>;
};
