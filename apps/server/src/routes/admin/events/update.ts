import type { Handler } from "hono";

import prisma from "@EventsHub/db";

import type { AdminVariables } from "@/middleware/require-admin";

import { updateEventBody } from "@/types/events";
import { validationError } from "@/errors";
import { eventSelect, findEventOr404 } from "@/routes/admin/events/event-select";
import { checkEventUpdate } from "@/routes/events/check-update";

export const updateAdminEvent: Handler<{ Variables: AdminVariables }, "/:id"> = async (c) => {
  const id = c.req.param("id");
  const parsed = updateEventBody.safeParse(await c.req.json().catch(() => undefined));
  if (!parsed.success) {
    throw validationError("Invalid request body", parsed.error);
  }
  const data = parsed.data;
  await checkEventUpdate(data, await findEventOr404(id));

  const event = await prisma.event.update({
    where: { id },
    data,
    select: eventSelect,
  });
  return c.json(event);
};
