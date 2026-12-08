import * as favoriteController from "@/controllers/favorites";
import { sessionFactory } from "@/lib/factory";
import { requireSession } from "@/middleware/require-session";

export const favoriteRoutes = sessionFactory.createApp();

favoriteRoutes.use(requireSession);
favoriteRoutes.get("/", ...favoriteController.list);
favoriteRoutes.post("/:eventId", ...favoriteController.add);
favoriteRoutes.delete("/:eventId", ...favoriteController.remove);
