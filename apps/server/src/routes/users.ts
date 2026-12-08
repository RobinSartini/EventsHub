import * as userController from "@/controllers/users";
import { factory } from "@/lib/factory";
import { requireAdmin } from "@/middleware/require-admin";
import { requireSession } from "@/middleware/require-session";

export const userRoutes = factory.createApp();

userRoutes.get("/", requireAdmin, ...userController.list);
userRoutes.patch("/:id", requireAdmin, ...userController.update);
userRoutes.get("/:id/public", requireSession, ...userController.showPublic);
