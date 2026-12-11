import * as orderController from "@/controllers/orders";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const orderRoutes = sessionFactory.createApp();

orderRoutes.get("/events/:id/tariffs", ...orderController.listTariffs);
orderRoutes.post("/events/:id/orders", requireSession, ...orderController.create);
orderRoutes.post("/orders/:id/confirm", requireSession, ...orderController.confirm);
