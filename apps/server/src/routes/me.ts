import * as meController from "@/controllers/me";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const meRoutes = sessionFactory.createApp();

meRoutes.get("/", requireSession, ...meController.show);
meRoutes.patch("/", requireSession, ...meController.update);
meRoutes.get("/notification-preferences", requireSession, ...meController.notificationPreferences);
meRoutes.patch(
  "/notification-preferences",
  requireSession,
  ...meController.updateNotificationPreferences,
);
