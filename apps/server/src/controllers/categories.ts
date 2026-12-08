import { factory } from "@/lib/factory";
import * as categoryService from "@/services/categories";

export const list = factory.createHandlers(async (c) => {
  return c.json(await categoryService.list());
});
