import prisma from "@EventsHub/db";

import type { ListAdminEventsQuery, UpdateEventBody } from "@/types/events";

import { notFound } from "@/errors";
import * as eventService from "@/services/events";
import { eventSelect } from "@/services/selects";

async function findEventOr404(id: string) {
  const existing = await prisma.event.findUnique({
    where: { id },
    select: { id: true, startDate: true, endDate: true },
  });
  if (!existing) {
    throw notFound("Event");
  }
  return existing;
}

export async function list({ page, pageSize }: ListAdminEventsQuery) {
  const [items, total] = await Promise.all([
    prisma.event.findMany({
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: eventSelect,
    }),
    prisma.event.count(),
  ]);
  return { items, total };
}

export async function update(id: string, data: UpdateEventBody) {
  await eventService.checkUpdate(data, await findEventOr404(id));

  return prisma.event.update({
    where: { id },
    data,
    select: eventSelect,
  });
}

export async function remove(id: string) {
  await findEventOr404(id);
  await prisma.event.delete({ where: { id } });
}
