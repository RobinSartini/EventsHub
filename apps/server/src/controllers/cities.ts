import { factory } from "@/lib/factory";
import * as cityService from "@/services/cities";

export const list = factory.createHandlers(async (c) => {
  return c.json(await cityService.list());
});
