import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { ownTicketOr404 } from "@/routes/tickets/own-ticket";
import { ticketPdf } from "@/routes/tickets/ticket-pdf";
import { ticketSelect } from "@/routes/tickets/ticket-select";

export const downloadTicketPdf: Handler<{ Variables: SessionVariables }, "/:id/pdf"> = async (
  c,
) => {
  const ticket = ownTicketOr404(
    await prisma.ticket.findUnique({ where: { id: c.req.param("id") }, select: ticketSelect }),
    c.get("userId"),
  );
  const pdf = new Uint8Array(await ticketPdf(ticket));
  return c.body(pdf, 200, {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="billet-${ticket.id}.pdf"`,
  });
};
