import prisma from "@EventsHub/db";
import type { Handler } from "hono";

export const listCities: Handler = async (c) => {
  const events = await prisma.event.findMany({
    where: { status: "published" },
    distinct: ["city"],
    orderBy: { city: "asc" },
    select: { city: true },
  });
  return c.json(events.map((event) => event.city));
};
