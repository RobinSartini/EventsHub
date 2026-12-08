import type { TicketEvent } from "@/types/tickets";

export type ReminderTicket = {
  id: string;
  user: { name: string; email: string };
  event: TicketEvent;
};

export type ReminderTimer = { reminderTimer?: ReturnType<typeof setInterval> };
