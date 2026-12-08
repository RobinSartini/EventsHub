import prisma from "@EventsHub/db";

import type { UpdateEventBody } from "@/types/events";

import { badRequest } from "@/errors";

export async function checkEventUpdate(
  data: UpdateEventBody,
  existing: { startDate: Date; endDate: Date | null },
) {
  const start = new Date(data.startDate ?? existing.startDate);
  const end = data.endDate === undefined ? existing.endDate : data.endDate;
  if (end && new Date(end) < start) {
    throw badRequest("endDate must be after startDate");
  }
  if (data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw badRequest("Unknown category");
    }
  }
}
