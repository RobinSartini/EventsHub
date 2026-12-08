import prisma from "@EventsHub/db";

import type { ListUsersQuery, UpdateUserBody } from "@/types/users";

import { badRequest, notFound } from "@/errors";
import { publicProfileSelect, userSelect } from "@/services/selects";

export async function list({ page, pageSize }: ListUsersQuery) {
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: userSelect,
    }),
    prisma.user.count(),
  ]);
  return { items, total };
}

export async function update(adminId: string, id: string, data: UpdateUserBody) {
  if (id === adminId) {
    throw badRequest("You cannot change your own role or status");
  }

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    throw notFound("User");
  }

  const user = await prisma.user.update({
    where: { id },
    data,
    select: userSelect,
  });
  if (data.status === "suspended") {
    await prisma.session.deleteMany({ where: { userId: id } });
  }
  return user;
}

export async function showPublic(id: string) {
  const profile = await prisma.user.findFirst({
    where: { id, status: "active", publicProfile: true },
    select: publicProfileSelect,
  });
  if (!profile) {
    throw notFound("Profile");
  }
  return profile;
}
