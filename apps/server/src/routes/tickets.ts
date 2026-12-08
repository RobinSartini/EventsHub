import * as ticketController from "@/controllers/tickets";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const ticketRoutes = sessionFactory.createApp();

ticketRoutes.use(requireSession);
ticketRoutes.get("/:id", ...ticketController.show);
ticketRoutes.get("/:id/pdf", ...ticketController.pdf);
ticketRoutes.post("/:id/scan", ...ticketController.scan);
