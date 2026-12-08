import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { badRequest, conflict, forbidden, notFound, validationError } from "@/errors";
import { isValidQrToken } from "@/routes/tickets/qr-token";
import { ticketSelect, withQrCode } from "@/routes/tickets/ticket-select";
import { scanTicketBody } from "@/types/tickets";

export const scanTicket: Handler<{ Variables: SessionVariables }, "/:id/scan"> = async (c) => {
  const id = c.req.param("id");
  const parsed = scanTicketBody.safeParse(await c.req.json().catch(() => undefined));
  if (!parsed.success) {
    throw validationError("Invalid request body", parsed.error);
  }
  if (!isValidQrToken(id, parsed.data.code)) {
    throw badRequest("Invalid ticket code");
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { event: { select: { organizerId: true, status: true } } },
  });
  if (!ticket) {
    throw notFound("Ticket");
  }
  if (ticket.event.organizerId !== c.get("userId")) {
    throw forbidden();
  }
  if (ticket.event.status === "cancelled") {
    throw conflict("Event is cancelled");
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
