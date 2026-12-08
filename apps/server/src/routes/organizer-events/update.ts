import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { organizerEventBody } from "@/types/events";
import { validationError } from "@/errors";
import { checkEventUpdate } from "@/routes/events/check-update";
import { eventSelect } from "@/routes/events/event-select";
import { findOwnEvent } from "@/routes/organizer-events/own-event";

export const updateMyEvent: Handler<{ Variables: SessionVariables }, "/:id"> = async (c) => {
  const id = c.req.param("id");
  const parsed = organizerEventBody.safeParse(await c.req.json().catch(() => undefined));
  if (!parsed.success) {
    throw validationError("Invalid request body", parsed.error);
  }
  const data = parsed.data;
  await checkEventUpdate(data, await findOwnEvent(id, c.get("userId")));

  const event = await prisma.event.update({ where: { id }, data, select: eventSelect });
  return c.json(event);
};
