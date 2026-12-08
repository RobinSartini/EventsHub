import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { post, signInAs } from "@tests/helpers";
import { qrToken } from "@/routes/tickets/qr-token";

import { ticketOf } from "@tests/feature/tickets/fixtures";

const findUnique = vi.mocked(prisma.ticket.findUnique);
const updateMany = vi.mocked(prisma.ticket.updateMany);
const findScanned = vi.mocked(prisma.ticket.findUniqueOrThrow);

const scannedAt = new Date("2027-01-15T19:45:00Z");
const validCode = { code: qrToken("tkt_1") };

function eventOf(organizerId: string, status = "published") {
  findUnique.mockResolvedValue({ event: { organizerId, status } } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  updateMany.mockResolvedValue({ count: 1 });
  findScanned.mockResolvedValue(ticketOf("user_1", scannedAt) as never);
});

describe("POST /tickets/:id/scan", () => {
  test("the organizer scans a ticket once, at the entrance", async () => {
    const { id, cookie } = await signInAs("user");
    eventOf(id);

    const res = await post("/tickets/tkt_1/scan", validCode, cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "tkt_1", scannedAt: scannedAt.toISOString() });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "tkt_1", scannedAt: null },
      data: { scannedAt: expect.any(Date) },
    });
  });

  test("an already scanned ticket is refused with 409", async () => {
    const { id, cookie } = await signInAs("user");
    eventOf(id);
    updateMany.mockResolvedValue({ count: 0 });

    const res = await post("/tickets/tkt_1/scan", validCode, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Ticket already scanned" });
  });

  test("only the organizer of the event can scan", async () => {
    const { cookie } = await signInAs("user");
    eventOf("someone-else");

    const res = await post("/tickets/tkt_1/scan", validCode, cookie);

    expect(res.status).toBe(403);
    expect(updateMany).not.toHaveBeenCalled();
  });

  test("a forged QR code is refused with 400 before the ticket is looked up", async () => {
    const { cookie } = await signInAs("user");

    const res = await post("/tickets/tkt_1/scan", { code: "tkt_1" }, cookie);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "Invalid ticket code" });
    expect(findUnique).not.toHaveBeenCalled();
  });

  test("a code signed for another ticket is refused with 400", async () => {
    const { cookie } = await signInAs("user");

    const res = await post("/tickets/tkt_1/scan", { code: qrToken("tkt_2") }, cookie);

    expect(res.status).toBe(400);
  });

  test("a ticket of a cancelled event is refused with 409", async () => {
    const { id, cookie } = await signInAs("user");
    eventOf(id, "cancelled");

    const res = await post("/tickets/tkt_1/scan", validCode, cookie);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "Event is cancelled" });
    expect(updateMany).not.toHaveBeenCalled();
  });

  test("an unknown ticket returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await post("/tickets/unknown/scan", { code: qrToken("unknown") }, cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await post("/tickets/tkt_1/scan", validCode);

    expect(res.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
