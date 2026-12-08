import type { TicketEvent } from "@/types/tickets";

export type ReminderTicket = {
  id: string;
  user: { name: string; email: string };
  event: TicketEvent;
};
