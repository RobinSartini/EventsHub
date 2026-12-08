import * as accountController from "@/controllers/account";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const accountRoutes = sessionFactory.createApp();

accountRoutes.post("/deletion", requireSession, ...accountController.remove);
