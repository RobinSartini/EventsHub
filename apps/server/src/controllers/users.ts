import { adminFactory, sessionFactory } from "@/lib/factory";
import { parseBody, parseParams, parseQuery } from "@/lib/request";
import * as userService from "@/services/users";
import { idParams } from "@/types/http";
import { listUsersQuery, updateUserBody } from "@/types/users";

export const list = adminFactory.createHandlers(async (c) => {
  const { items, total } = await userService.list(parseQuery(c, listUsersQuery));
  c.header("X-Total-Count", String(total));
  return c.json(items);
});

export const update = adminFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  const data = await parseBody(c, updateUserBody);
  return c.json(await userService.update(c.get("adminId"), id, data));
});

export const showPublic = sessionFactory.createHandlers(async (c) => {
  const { id } = parseParams(c, idParams);
  return c.json(await userService.showPublic(id));
});
