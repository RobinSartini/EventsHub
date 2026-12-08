import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { eventSelect } from "@/routes/events/event-select";

export const listFavorites: Handler<{ Variables: SessionVariables }> = async (c) => {
  const favorites = await prisma.favorite.findMany({
    where: { userId: c.get("userId") },
    orderBy: { createdAt: "desc" },
    select: { event: { select: eventSelect } },
  });
  return c.json(favorites.map((favorite) => favorite.event));
};
