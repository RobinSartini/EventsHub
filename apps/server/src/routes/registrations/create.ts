import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { conflict, notFound } from "@/errors";
import { registrationSelect } from "@/routes/registrations/registration-select";

export const register: Handler<
  { Variables: SessionVariables },
  "/events/:id/registrations"
> = async (c) => {
  const eventId = c.req.param("id");
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { status: true } });
  if (!event) {
    throw notFound("Event");
  }
  if (event.status === "cancelled") {
    throw conflict("Event is cancelled");
  }

  const registration = await prisma.ticket.create({
    data: { eventId, userId: c.get("userId") },
    select: registrationSelect,
  });
  return c.json(registration, 201);
};
