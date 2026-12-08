import prisma from "@EventsHub/db";

import { badRequest } from "@/errors";

export async function list() {
  return prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });
}

export async function assertExists(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!category) {
    throw badRequest("Unknown category");
  }
}
