import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { conflict, forbidden, notFound } from "@/errors";
import { ticketSelect, withQrCode } from "@/routes/tickets/ticket-select";

export const scanTicket: Handler<{ Variables: SessionVariables }, "/:id/scan"> = async (c) => {
  const id = c.req.param("id");
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { event: { select: { organizerId: true } } },
  });
  if (!ticket) {
    throw notFound("Ticket");
  }
  if (ticket.event.organizerId !== c.get("userId")) {
    throw forbidden();
  }

  const { count } = await prisma.ticket.updateMany({
    where: { id, scannedAt: null },
    data: { scannedAt: new Date() },
  });
  if (count === 0) {
    throw conflict("Ticket already scanned");
  }
  const scanned = await prisma.ticket.findUniqueOrThrow({ where: { id }, select: ticketSelect });
  return c.json(await withQrCode(scanned));
};
