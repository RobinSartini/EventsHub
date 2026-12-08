import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { conflict, notFound } from "@/errors";
import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";
import { registrationSelect } from "@/routes/registrations/registration-select";
import { remainingSeats } from "@/routes/registrations/seats";

const isUniqueViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2002";

export const register: Handler<
  { Variables: SessionVariables },
  "/events/:id/registrations"
> = async (c) => {
  const eventId = c.req.param("id");
  const userId = c.get("userId");

  const registration = await prisma
    .$transaction(async (tx) => {
      const [event] = await tx.$queryRaw<
        { status: string; capacity: number | null; startDate: Date }[]
      >`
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
      throw isUniqueViolation(error) ? conflict("Already registered") : error;
    });
  sendRegistrationConfirmation(registration).catch((error: unknown) => {
    console.error("Registration confirmation email failed:", error);
  });
  return c.json(registration, 201);
};
