import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { eventSelect } from "@/routes/events/event-select";
import { findOwnEvent } from "@/routes/organizer-events/own-event";

export const cancelMyEvent: Handler<{ Variables: SessionVariables }, "/:id/cancel"> = async (c) => {
  const id = c.req.param("id");
  await findOwnEvent(id, c.get("userId"));

  const event = await prisma.event.update({
    where: { id },
    data: { status: "cancelled" },
    select: eventSelect,
  });
  return c.json(event);
};
