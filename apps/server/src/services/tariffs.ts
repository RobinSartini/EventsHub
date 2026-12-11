import prisma from "@EventsHub/db";

import { isPrismaError, notFound } from "@/errors";
import { fewestSeats, remainingSeats } from "@/lib/seats";
import { tariffSelect } from "@/services/selects";

export const DEFAULT_TARIFF = "Standard";

type Db = Pick<typeof prisma, "tariff" | "ticket">;

export async function syncDefault(eventId: string, priceCents: number) {
  const others = await prisma.tariff.count({ where: { eventId, name: { not: DEFAULT_TARIFF } } });
  if (others === 0) {
    try {
      await prisma.tariff.upsert({
        where: { eventId_name: { eventId, name: DEFAULT_TARIFF } },
        create: { eventId, name: DEFAULT_TARIFF, priceCents },
        update: { priceCents },
      });
    } catch (error) {
      if (!isPrismaError(error, "P2002")) {
        throw error;
      }
    }
  }
}

export async function available(db: Db, eventId: string, capacity: number | null, ids?: string[]) {
  const [tariffs, taken] = await Promise.all([
    db.tariff.findMany({
      where: { eventId, ...(ids && { id: { in: ids } }) },
      orderBy: [{ priceCents: "asc" }, { name: "asc" }],
      select: tariffSelect,
    }),
    db.ticket.count({ where: { eventId } }),
  ]);
  const eventLeft = remainingSeats(capacity, taken);
  return {
    eventLeft,
    tariffs: tariffs.map(({ capacity: limit, _count, ...tariff }) => ({
      ...tariff,
      remaining: fewestSeats(eventLeft, remainingSeats(limit, _count.tickets)),
    })),
  };
}

export async function list(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { capacity: true, priceCents: true },
  });
  if (!event) {
    throw notFound("Event");
  }
  await syncDefault(eventId, event.priceCents);
  return (await available(prisma, eventId, event.capacity)).tariffs;
}
