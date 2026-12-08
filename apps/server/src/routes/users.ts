import * as userController from "@/controllers/users";
import { adminFactory } from "@/lib/factory";
import { requireAdmin } from "@/middleware/require-admin";

export const userRoutes = adminFactory.createApp();

userRoutes.use(requireAdmin);
userRoutes.get("/", ...userController.list);
userRoutes.patch("/:id", ...userController.update);
