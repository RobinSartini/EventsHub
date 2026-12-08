import { auth } from "@EventsHub/auth";

import { forbidden, unauthorized } from "@/errors";
import { adminFactory } from "@/lib/factory";

export const requireAdmin = adminFactory.createMiddleware(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    throw unauthorized();
  }
  if (session.user.role !== "admin") {
    throw forbidden();
  }
  c.set("adminId", session.user.id);
  await next();
});
