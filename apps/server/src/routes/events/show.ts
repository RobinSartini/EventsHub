import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import { notFound } from "@/errors";
import { eventSelect } from "@/routes/events/event-select";
import { remainingSeats } from "@/routes/registrations/seats";

export const showEvent: Handler = async (c) => {
  const id = c.req.param("id");
  const [event, taken] = await Promise.all([
    prisma.event.findUnique({ where: { id }, select: eventSelect }),
    prisma.ticket.count({ where: { eventId: id } }),
  ]);
  if (!event) {
    throw notFound("Event");
  }
  return c.json({ ...event, remainingSeats: remainingSeats(event.capacity, taken) });
};
