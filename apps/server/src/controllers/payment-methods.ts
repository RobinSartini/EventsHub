import { sessionFactory } from "@/lib/factory";
import { parseParams } from "@/lib/request";
import * as paymentMethodService from "@/services/payment-methods";
import { paymentMethodParams } from "@/types/payment-methods";

export const list = sessionFactory.createHandlers(async (c) => {
  return c.json(await paymentMethodService.list(c.get("userId")));
});

export const setup = sessionFactory.createHandlers(async (c) => {
  return c.json(await paymentMethodService.setup(c.get("userId")));
});

export const remove = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, paymentMethodParams);
  await paymentMethodService.remove(c.get("userId"), id);
  return c.body(null, 204);
});
