import { factory, sessionFactory } from "@/lib/factory";
import { parseBody, parseParams } from "@/lib/request";
import * as orderService from "@/services/orders";
import * as tariffService from "@/services/tariffs";
import { idParams } from "@/types/http";
import { orderCreateBody } from "@/types/orders";

export const listTariffs = factory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await tariffService.list(id));
});

export const create = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  const body = await parseBody(c, orderCreateBody);
  return c.json(await orderService.create(id, c.get("userId"), body), 201);
});

export const confirm = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await orderService.confirm(id, c.get("userId")));
});
