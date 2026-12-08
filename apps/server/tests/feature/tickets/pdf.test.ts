import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { get, signInAs } from "@tests/helpers";
import { ticketOf } from "@tests/feature/tickets/fixtures";

const findUnique = vi.mocked(prisma.ticket.findUnique);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /tickets/:id/pdf", () => {
  test("the registered user downloads their ticket as a PDF", async () => {
    const { id, cookie } = await signInAs("user");
    findUnique.mockResolvedValue(ticketOf(id) as never);

    const res = await get("/tickets/tkt_1/pdf", cookie);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe('attachment; filename="billet-tkt_1.pdf"');
    const bytes = Buffer.from(await res.arrayBuffer());
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  });

  test("characters the PDF font cannot draw do not break the download", async () => {
    const { id, cookie } = await signInAs("user");
    const ticket = ticketOf(id);
    findUnique.mockResolvedValue({
      ...ticket,
      event: { ...ticket.event, name: "Fête 🎉 東京" },
    } as never);

    const res = await get("/tickets/tkt_1/pdf", cookie);

    expect(res.status).toBe(200);
  });

  test("another user cannot download the ticket", async () => {
    const { cookie } = await signInAs("user");
    findUnique.mockResolvedValue(ticketOf("someone-else") as never);

    const res = await get("/tickets/tkt_1/pdf", cookie);

    expect(res.status).toBe(403);
  });

  test("a visitor without a session gets 401", async () => {
    const res = await get("/tickets/tkt_1/pdf");

    expect(res.status).toBe(401);
  });
});
