import { forbidden, notFound } from "@/errors";

export function ownTicketOr404<T extends { userId: string }>(ticket: T | null, userId: string): T {
  if (!ticket) {
    throw notFound("Ticket");
  }
  if (ticket.userId !== userId) {
    throw forbidden();
  }
  return ticket;
}
