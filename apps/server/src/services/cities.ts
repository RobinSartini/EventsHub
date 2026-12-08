import prisma from "@EventsHub/db";

export async function list() {
  const events = await prisma.event.findMany({
    where: { status: "published" },
    distinct: ["city"],
    orderBy: { city: "asc" },
    select: { city: true },
  });
  return events.map((event) => event.city);
}
