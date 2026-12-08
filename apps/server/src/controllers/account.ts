import { sessionFactory } from "@/lib/factory";
import { parseBody } from "@/lib/request";
import * as accountService from "@/services/account";
import { accountDeletionBody } from "@/types/account";

export const remove = sessionFactory.createHandlers(async (c) => {
  const { password } = await parseBody(c, accountDeletionBody);
  await accountService.remove(c.get("userId"), password);
  return c.body(null, 204);
});
