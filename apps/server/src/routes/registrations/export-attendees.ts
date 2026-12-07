import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { assertEventOrganizer, attendeeSelect } from "@/routes/registrations/attendees";
import { attendeesCsv } from "@/routes/registrations/attendees-csv";

export const exportAttendees: Handler<
  { Variables: SessionVariables },
  "/events/:id/registrations/export"
> = async (c) => {
  const eventId = c.req.param("id");
  await assertEventOrganizer(eventId, c.get("userId"));
  const attendees = await prisma.ticket.findMany({
    where: { eventId },
    orderBy: { createdAt: "asc" },
    select: attendeeSelect,
  });
  return c.body(attendeesCsv(attendees), 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="inscrits.csv"',
  });
};
