import prisma from "@EventsHub/db";
import { type MockedFunction, vi } from "vitest";

export const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);

type Mocks = {
  findEvent: MockedFunction<typeof prisma.event.findUnique>;
  countOtherTariffs: MockedFunction<typeof prisma.tariff.count>;
  upsertTariff: MockedFunction<typeof prisma.tariff.upsert>;
  findTariffs: MockedFunction<typeof prisma.tariff.findMany>;
  countTickets: MockedFunction<typeof prisma.ticket.count>;
  createTickets: MockedFunction<typeof prisma.ticket.createMany>;
  findTicket: MockedFunction<typeof prisma.ticket.findFirst>;
  createOrder: MockedFunction<typeof prisma.order.create>;
  findOrder: MockedFunction<typeof prisma.order.findUnique>;
  readOrder: MockedFunction<typeof prisma.order.findUniqueOrThrow>;
  findOrders: MockedFunction<typeof prisma.order.findMany>;
  updateOrder: MockedFunction<typeof prisma.order.update>;
  transaction: MockedFunction<typeof prisma.$transaction>;
  lockEvent: MockedFunction<typeof prisma.$queryRaw>;
};

export const mocks: Mocks = {
  findEvent: vi.mocked(prisma.event.findUnique),
  countOtherTariffs: vi.mocked(prisma.tariff.count),
  upsertTariff: vi.mocked(prisma.tariff.upsert),
  findTariffs: vi.mocked(prisma.tariff.findMany),
  countTickets: vi.mocked(prisma.ticket.count),
  createTickets: vi.mocked(prisma.ticket.createMany),
  findTicket: vi.mocked(prisma.ticket.findFirst),
  createOrder: vi.mocked(prisma.order.create),
  findOrder: vi.mocked(prisma.order.findUnique),
  readOrder: vi.mocked(prisma.order.findUniqueOrThrow),
  findOrders: vi.mocked(prisma.order.findMany),
  updateOrder: vi.mocked(prisma.order.update),
  transaction: vi.mocked(prisma.$transaction),
  lockEvent: vi.mocked(prisma.$queryRaw),
};

export function tariff(id: string, priceCents: number, capacity: number | null = null, sold = 0) {
  return {
    id,
    eventId: "evt_1",
    name: `Tarif ${id}`,
    description: null,
    priceCents,
    capacity,
    _count: { tickets: sold },
  };
}

export function order(fields: Record<string, unknown> = {}) {
  return {
    id: "ord_1",
    userId: "user_1",
    eventId: "evt_1",
    status: "pending",
    totalCents: 3000,
    paymentIntentId: "pi_1",
    createdAt: new Date("2027-01-01T10:00:00Z"),
    items: [{ tariffId: "t_full", name: "Tarif t_full", unitPriceCents: 1500, quantity: 2 }],
    ...fields,
  };
}

export function stubStripe(reply: (url: string, init: RequestInit) => unknown) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) =>
    Response.json(reply(url, init)),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** `event` tickets are taken in all, `mine` of them by the current user. */
export function stubTickets(event: number, mine: number) {
  mocks.countTickets.mockImplementation((async (args: { where: { userId?: string } }) =>
    args.where.userId ? mine : event) as never);
}

export function resetMocks() {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(((run: (tx: typeof prisma) => unknown) =>
    run(prisma)) as never);
  mocks.findEvent.mockResolvedValue({
    status: "published",
    startDate: tomorrow,
    capacity: 100,
    priceCents: 1500,
  } as never);
  mocks.lockEvent.mockResolvedValue([
    { status: "published", startDate: tomorrow, capacity: 100, priceCents: 1500 },
  ] as never);
  mocks.countOtherTariffs.mockResolvedValue(0);
  mocks.findTariffs.mockResolvedValue([tariff("t_full", 1500)] as never);
  stubTickets(0, 0);
  mocks.createOrder.mockResolvedValue({ id: "ord_1" } as never);
  mocks.findTicket.mockResolvedValue(null);
}
