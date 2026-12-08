import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

export const removeFavorite: Handler<{ Variables: SessionVariables }, "/:eventId"> = async (c) => {
  await prisma.favorite.deleteMany({
    where: { userId: c.get("userId"), eventId: c.req.param("eventId") },
  });
  return c.body(null, 204);
};
