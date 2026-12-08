import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { ownTicketOr404 } from "@/routes/tickets/own-ticket";
import { ticketSelect, withQrCode } from "@/routes/tickets/ticket-select";

export const showTicket: Handler<{ Variables: SessionVariables }, "/:id"> = async (c) => {
  const ticket = ownTicketOr404(
    await prisma.ticket.findUnique({ where: { id: c.req.param("id") }, select: ticketSelect }),
    c.get("userId"),
  );
  return c.json(await withQrCode(ticket));
};
