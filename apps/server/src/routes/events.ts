import * as eventController from "@/controllers/events";
import { factory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const eventRoutes = factory.createApp();

eventRoutes.get("/", ...eventController.list);
eventRoutes.get("/map", ...eventController.map);
eventRoutes.get("/:id", ...eventController.show);
eventRoutes.post("/", requireSession, ...eventController.create);
eventRoutes.patch("/:id", requireSession, ...eventController.update);
eventRoutes.post("/:id/cancel", requireSession, ...eventController.cancel);
