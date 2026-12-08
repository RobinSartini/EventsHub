import prisma from "@EventsHub/db";

import { unauthorized } from "@/errors";
import { profileSelect } from "@/services/selects";

export async function show(userId: string) {
  const now = new Date();
  const [user, outingsCount, favoritesCount, upcomingReservationsCount, organizedEventsCount] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: profileSelect }),
      prisma.ticket.count({
        where: { userId, event: { status: "published", startDate: { lt: now } } },
      }),
      prisma.favorite.count({ where: { userId } }),
      prisma.ticket.count({
        where: { userId, event: { status: "published", startDate: { gte: now } } },
      }),
      prisma.event.count({ where: { organizerId: userId } }),
    ]);
  if (!user) {
    throw unauthorized();
  }
  return {
    ...user,
    stats: { outingsCount, favoritesCount, upcomingReservationsCount, organizedEventsCount },
  };
}
