import prisma from "@EventsHub/db";

import type { LockedEvent } from "@/types/registrations";

import { conflict, forbidden, isPrismaError, notFound } from "@/errors";
import { attendeesCsv } from "@/lib/attendees-csv";
import { remainingSeats } from "@/lib/seats";
import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";
import * as eventService from "@/services/events";
import { attendeeSelect, registrationSelect } from "@/services/selects";

export async function register(eventId: string, userId: string) {
  const registration = await prisma
    .$transaction(async (tx) => {
      const [event] = await tx.$queryRaw<LockedEvent[]>`
        SELECT status, capacity, "startDate" FROM event WHERE id = ${eventId} FOR UPDATE`;
      if (!event) {
        throw notFound("Event");
      }
      if (event.status === "cancelled") {
        throw conflict("Event is cancelled");
      }
      if (event.startDate <= new Date()) {
        throw conflict("Event has already started");
      }
      const taken = await tx.ticket.count({ where: { eventId } });
      if (remainingSeats(event.capacity, taken) === 0) {
        throw conflict("Event is full");
      }
      return tx.ticket.create({ data: { eventId, userId }, select: registrationSelect });
    })
    .catch((error: unknown) => {
      throw isPrismaError(error, "P2002") ? conflict("Already registered") : error;
    });
  sendRegistrationConfirmation(registration).catch((error: unknown) => {
    console.error("Registration confirmation email failed:", error);
  });
  return registration;
}

export async function unregister(id: string, userId: string) {
  const registration = await prisma.ticket.findUnique({ where: { id }, select: { userId: true } });
  if (!registration) {
    throw notFound("Registration");
  }
  if (registration.userId !== userId) {
    throw forbidden();
  }
  await prisma.ticket.delete({ where: { id } });
}

export async function listMine(userId: string) {
  return prisma.ticket.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: registrationSelect,
  });
}

export async function listAttendees(eventId: string, organizerId: string) {
  await eventService.findOwn(eventId, organizerId);
  return prisma.ticket.findMany({
    where: { eventId },
    orderBy: { createdAt: "asc" },
    select: attendeeSelect,
  });
}

export async function exportAttendees(eventId: string, organizerId: string) {
  return attendeesCsv(await listAttendees(eventId, organizerId));
}
