import * as adminEventController from "@/controllers/admin-events";
import { adminFactory } from "@/lib/factory";
import { requireAdmin } from "@/middleware/require-admin";

export const adminEventRoutes = adminFactory.createApp();

adminEventRoutes.use(requireAdmin);
adminEventRoutes.get("/", ...adminEventController.list);
adminEventRoutes.patch("/:id", ...adminEventController.update);
adminEventRoutes.delete("/:id", ...adminEventController.remove);
