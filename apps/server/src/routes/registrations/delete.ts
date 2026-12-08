import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { forbidden, notFound } from "@/errors";

export const unregister: Handler<{ Variables: SessionVariables }, "/registrations/:id"> = async (
  c,
) => {
  const id = c.req.param("id");
  const registration = await prisma.ticket.findUnique({ where: { id }, select: { userId: true } });
  if (!registration) {
    throw notFound("Registration");
  }
  if (registration.userId !== c.get("userId")) {
    throw forbidden();
  }

  await prisma.ticket.delete({ where: { id } });
  return c.body(null, 204);
};
