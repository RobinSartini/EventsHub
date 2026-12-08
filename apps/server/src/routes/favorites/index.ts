import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { addFavorite } from "@/routes/favorites/add";
import { listFavorites } from "@/routes/favorites/list";
import { removeFavorite } from "@/routes/favorites/remove";

export const favoriteRoutes = new Hono<{ Variables: SessionVariables }>();

favoriteRoutes.use(requireSession);
favoriteRoutes.get("/", listFavorites);
favoriteRoutes.post("/:eventId", addFavorite);
favoriteRoutes.delete("/:eventId", removeFavorite);
