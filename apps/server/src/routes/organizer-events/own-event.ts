import prisma from "@EventsHub/db";

import { forbidden, notFound } from "@/errors";

export async function findOwnEvent(id: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id },
    select: { organizerId: true, startDate: true, endDate: true },
  });
  if (!event) {
    throw notFound("Event");
  }
  if (event.organizerId !== userId) {
    throw forbidden();
  }
  return event;
}
