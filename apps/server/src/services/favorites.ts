import prisma from "@EventsHub/db";

import { isPrismaError, notFound } from "@/errors";
import { eventSelect } from "@/services/selects";

export async function list(userId: string) {
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: { event: { select: eventSelect } },
  });
  return favorites.map((favorite) => favorite.event);
}

export async function add(userId: string, eventId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true } });
  if (!event) {
    throw notFound("Event");
  }

  try {
    await prisma.favorite.upsert({
      where: { userId_eventId: { userId, eventId } },
      create: { userId, eventId },
      update: {},
    });
  } catch (error) {
    if (!isPrismaError(error, "P2002")) {
      throw error;
    }
  }
}

export async function remove(userId: string, eventId: string) {
  await prisma.favorite.deleteMany({ where: { userId, eventId } });
}
