import { sessionFactory } from "@/lib/factory";
import { parseParams } from "@/lib/request";
import * as favoriteService from "@/services/favorites";
import { eventIdParams } from "@/types/http";

export const list = sessionFactory.createHandlers(async (c) => {
  return c.json(await favoriteService.list(c.get("userId")));
});

export const add = sessionFactory.createHandlers(async (c) => {
  const { eventId } = parseParams(c, eventIdParams);
  await favoriteService.add(c.get("userId"), eventId);
  return c.body(null, 204);
});

export const remove = sessionFactory.createHandlers(async (c) => {
  const { eventId } = parseParams(c, eventIdParams);
  await favoriteService.remove(c.get("userId"), eventId);
  return c.body(null, 204);
});
