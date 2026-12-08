import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { ticketSelect } from "@/routes/tickets/ticket-select";

import { get, json, signInAs } from "@tests/helpers";
import { ticketOf } from "@tests/feature/tickets/fixtures";

const findUnique = vi.mocked(prisma.ticket.findUnique);

type TicketResponse = { id: string; holderName: string; qrCode: string; user?: unknown };

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /tickets/:id", () => {
  test("the registered user gets their ticket with a unique QR code", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(ticketOf(id) as never);

    const res = await get("/tickets/tkt_1", cookie);

    expect(res.status).toBe(200);
    const ticket = await json<TicketResponse>(res);
    expect(ticket).toMatchObject({ id: "tkt_1", holderName: "Ada Lovelace", scannedAt: null });
    expect(ticket).not.toHaveProperty("user");
    expect(ticket.qrCode).toMatch(/^data:image\/svg\+xml;base64,/);
    const svg = Buffer.from(ticket.qrCode.split(",")[1]!, "base64").toString();
    expect(svg).toContain("<svg");
    expect(findUnique).toHaveBeenCalledWith({ where: { id: "tkt_1" }, select: ticketSelect });
  });

  test("two tickets get two different QR codes", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValueOnce(ticketOf(id) as never);
    findUnique.mockResolvedValueOnce({ ...ticketOf(id), id: "tkt_2" } as never);

    const first = await json<TicketResponse>(await get("/tickets/tkt_1", cookie));
    const second = await json<TicketResponse>(await get("/tickets/tkt_2", cookie));

    expect(first.qrCode).not.toBe(second.qrCode);
  });

  test("another user cannot see the ticket", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(ticketOf("someone-else") as never);

    const res = await get("/tickets/tkt_1", cookie);

    expect(res.status).toBe(403);
  });

  test("an unknown ticket returns 404", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(null);

    const res = await get("/tickets/unknown", cookie);

    expect(res.status).toBe(404);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await get("/tickets/tkt_1");

    expect(res.status).toBe(401);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
