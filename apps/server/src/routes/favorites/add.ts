import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { notFound } from "@/errors";

export const addFavorite: Handler<{ Variables: SessionVariables }, "/:eventId"> = async (c) => {
  const eventId = c.req.param("eventId");
  const userId = c.get("userId");
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
  if (!event) {
    throw notFound("Event");
  }

  await prisma.favorite.upsert({
    where: { userId_eventId: { userId, eventId } },
    create: { userId, eventId },
    update: {},
  });
  return c.body(null, 204);
};
