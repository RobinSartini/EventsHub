import { auth } from "@EventsHub/auth";
import { createMiddleware } from "hono/factory";

import { unauthorized } from "@/errors";

export type SessionVariables = { userId: string };

export const requireSession = createMiddleware<{ Variables: SessionVariables }>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw unauthorized();
  }
  c.set("userId", session.user.id);
  await next();
});
