import * as paymentMethodController from "@/controllers/payment-methods";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const paymentMethodRoutes = sessionFactory.createApp();

paymentMethodRoutes.use(requireSession);
paymentMethodRoutes.get("/", ...paymentMethodController.list);
paymentMethodRoutes.post("/setup", ...paymentMethodController.setup);
paymentMethodRoutes.delete("/:id", ...paymentMethodController.remove);
