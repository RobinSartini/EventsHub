import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { assertEventOrganizer, attendeeSelect } from "@/routes/registrations/attendees";

export const listAttendees: Handler<
  { Variables: SessionVariables },
  "/events/:id/registrations"
> = async (c) => {
  const eventId = c.req.param("id");
  await assertEventOrganizer(eventId, c.get("userId"));
  const attendees = await prisma.ticket.findMany({
    where: { eventId },
    orderBy: { createdAt: "asc" },
    select: attendeeSelect,
  });
  return c.json(attendees);
};
