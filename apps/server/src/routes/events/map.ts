import prisma from "@EventsHub/db";
import type { Handler } from "hono";

import { mapEventsQuery } from "@/types/events";
import { validationError } from "@/errors";
import { eventSelect } from "@/routes/events/event-select";
import { eventFilters } from "@/routes/events/list";

export const mapEvents: Handler = async (c) => {
  const parsed = mapEventsQuery.safeParse(c.req.query());
  if (!parsed.success) {
    throw validationError("Invalid query", parsed.error);
  }
  const [minLng, minLat, maxLng, maxLat] = parsed.data.bbox;

  const events = await prisma.event.findMany({
    where: {
      ...eventFilters(parsed.data),
      latitude: { gte: minLat, lte: maxLat },
      longitude: { gte: minLng, lte: maxLng },
    },
    orderBy: [{ startDate: "asc" }, { id: "asc" }],
    take: 500,
    select: eventSelect,
  });
  return c.json(events);
};
