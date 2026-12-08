import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { downloadTicketPdf } from "@/routes/tickets/pdf";
import { scanTicket } from "@/routes/tickets/scan";
import { showTicket } from "@/routes/tickets/show";

export const ticketRoutes = new Hono<{ Variables: SessionVariables }>();

ticketRoutes.use(requireSession);
ticketRoutes.get("/:id", showTicket);
ticketRoutes.get("/:id/pdf", downloadTicketPdf);
ticketRoutes.post("/:id/scan", scanTicket);
