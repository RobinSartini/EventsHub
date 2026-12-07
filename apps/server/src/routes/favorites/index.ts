import { Hono } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { requireSession } from "@/middleware/require-session";
import { addFavorite } from "@/routes/favorites/add";

export const favoriteRoutes = new Hono<{ Variables: SessionVariables }>();

favoriteRoutes.use(requireSession);
favoriteRoutes.post("/:eventId", addFavorite);
