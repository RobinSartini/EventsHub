import prisma from "@EventsHub/db";

import type { NotificationPreferencesBody, ProfileUpdateBody } from "@/types/me";

import { unauthorized } from "@/errors";
import { notificationPreferencesSelect, profileSelect } from "@/services/selects";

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

export async function update(userId: string, data: ProfileUpdateBody) {
  await prisma.user.update({ where: { id: userId }, data, select: { id: true } });
  return show(userId);
}

export async function notificationPreferences(userId: string) {
  const preferences = await prisma.user.findUnique({
    where: { id: userId },
    select: notificationPreferencesSelect,
  });
  if (!preferences) {
    throw unauthorized();
  }
  return preferences;
}

export async function updateNotificationPreferences(
  userId: string,
  data: NotificationPreferencesBody,
) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: notificationPreferencesSelect,
  });
}
