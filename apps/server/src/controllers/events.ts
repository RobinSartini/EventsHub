import { factory, sessionFactory } from "@/lib/factory";
import { parseBody, parseParams, parseQuery } from "@/lib/request";
import * as eventService from "@/services/events";
import {
  createEventBody,
  listEventsQuery,
  mapEventsQuery,
  organizerEventBody,
} from "@/types/events";
import { idParams } from "@/types/http";

export const list = factory.createHandlers(async (c) => {
  const { items, total } = await eventService.list(parseQuery(c, listEventsQuery));
  c.header("X-Total-Count", String(total));
  return c.json(items);
});

export const map = factory.createHandlers(async (c) => {
  const { bbox } = parseQuery(c, mapEventsQuery);
  return c.json(await eventService.listInArea(bbox));
});

export const show = factory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await eventService.show(id));
});

export const create = sessionFactory.createHandlers(async (c) => {
  const data = await parseBody(c, createEventBody);
  return c.json(await eventService.create(c.get("userId"), data), 201);
});

export const update = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  const data = await parseBody(c, organizerEventBody);
  return c.json(await eventService.update(id, c.get("userId"), data));
});

export const cancel = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await eventService.cancel(id, c.get("userId")));
});
