import * as meController from "@/controllers/me";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const meRoutes = sessionFactory.createApp();

meRoutes.get("/", requireSession, ...meController.show);
