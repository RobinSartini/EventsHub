import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import type { SessionVariables } from "@/middleware/require-session";

import { createEventBody } from "@/types/events";
import { badRequest, validationError } from "@/errors";
import { eventSelect } from "@/routes/events/event-select";

export const createEvent: Handler<{ Variables: SessionVariables }> = async (c) => {
  const parsed = createEventBody.safeParse(await c.req.json().catch(() => undefined));
  if (!parsed.success) {
    throw validationError("Invalid request body", parsed.error);
  }
  const data = parsed.data;
  if (data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw badRequest("Unknown category");
    }
  }

  const event = await prisma.event.create({
    data: { ...data, organizerId: c.get("userId") },
    select: eventSelect,
  });
  return c.json(event, 201);
};
