import * as registrationController from "@/controllers/registrations";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const registrationRoutes = sessionFactory.createApp();

registrationRoutes.post(
  "/events/:id/registrations",
  requireSession,
  ...registrationController.register,
);
registrationRoutes.get(
  "/events/:id/registrations",
  requireSession,
  ...registrationController.listAttendees,
);
registrationRoutes.get(
  "/events/:id/registrations/export",
  requireSession,
  ...registrationController.exportAttendees,
);
registrationRoutes.delete(
  "/registrations/:id",
  requireSession,
  ...registrationController.unregister,
);
registrationRoutes.get("/me/registrations", requireSession, ...registrationController.listMine);
