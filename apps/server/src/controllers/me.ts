import { sessionFactory } from "@/lib/factory";
import * as meService from "@/services/me";

export const show = sessionFactory.createHandlers(async (c) => {
  return c.json(await meService.show(c.get("userId")));
});
