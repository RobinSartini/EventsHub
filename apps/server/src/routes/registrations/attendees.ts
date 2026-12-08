import prisma from "@EventsHub/db";

import { forbidden, notFound } from "@/errors";

export const attendeeSelect = {
  id: true,
  createdAt: true,
  scannedAt: true,
  user: { select: { id: true, name: true, email: true } },
} as const;

export async function assertEventOrganizer(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { organizerId: true },
  });
  if (!event) {
    throw notFound("Event");
  }
  if (event.organizerId !== userId) {
    throw forbidden();
  }
}
