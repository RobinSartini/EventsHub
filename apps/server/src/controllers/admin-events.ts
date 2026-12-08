import { adminFactory } from "@/lib/factory";
import { parseBody, parseParams, parseQuery } from "@/lib/request";
import * as adminEventService from "@/services/admin-events";
import { listAdminEventsQuery, updateEventBody } from "@/types/events";
import { idParams } from "@/types/http";

export const list = adminFactory.createHandlers(async (c) => {
  const { items, total } = await adminEventService.list(parseQuery(c, listAdminEventsQuery));
  c.header("X-Total-Count", String(total));
  return c.json(items);
});

export const update = adminFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  const data = await parseBody(c, updateEventBody);
  return c.json(await adminEventService.update(id, data));
});

export const remove = adminFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  await adminEventService.remove(id);
  return c.body(null, 204);
});
