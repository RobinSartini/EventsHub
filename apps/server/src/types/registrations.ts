import type { TicketEvent } from "@/types/tickets";

export type LockedEvent = {
  status: string;
  capacity: number | null;
  startDate: Date;
  priceCents: number;
};

export type ConfirmedRegistration = { id: string; userId: string; event: TicketEvent };

export type CsvAttendee = {
  createdAt: Date;
  scannedAt: Date | null;
  user: { name: string; email: string };
};

export type MailMessage = { to: string; subject: string; text: string };
