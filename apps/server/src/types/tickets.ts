import { z } from "zod";

export const scanTicketBody = z.object({ code: z.string().min(1) });

export type ScanTicketBody = z.infer<typeof scanTicketBody>;

export type TicketEvent = { name: string; startDate: Date; location: string; city: string };

export type TicketWithHolder = { id: string; user: { name: string } };

export type PrintableTicket = { id: string; user: { name: string }; event: TicketEvent };
