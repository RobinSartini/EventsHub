import { auth } from "@EventsHub/auth";

import { unauthorized } from "@/errors";
import { sessionFactory } from "@/lib/factory";

export const requireSession = sessionFactory.createMiddleware(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw unauthorized();
  }
  c.set("userId", session.user.id);
  await next();
});
