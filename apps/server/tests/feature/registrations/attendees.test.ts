import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { attendeeSelect } from "@/routes/registrations/attendees";

import { get, signInAs } from "@tests/helpers";

const findEvent = vi.mocked(prisma.event.findUnique);
const findTickets = vi.mocked(prisma.ticket.findMany);

const attendees = [
  {
    id: "tkt_1",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    scannedAt: new Date("2027-01-15T19:45:00Z"),
    user: { id: "user_1", name: "Ada Lovelace", email: "ada@example.com" },
  },
  {
    id: "tkt_2",
    createdAt: new Date("2026-12-02T10:00:00Z"),
    scannedAt: null,
    user: { id: "user_2", name: '=HYPERLINK("x"), "Bob"', email: "bob@example.com" },
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  findTickets.mockResolvedValue(attendees as never);
});

describe.each(["/events/evt_1/registrations", "/events/evt_1/registrations/export"])(
  "GET %s access",
  (path) => {
    test("only the organizer of the event has access", async () => {
      const { cookie } = await signInAs("user");
      findEvent.mockResolvedValue({ organizerId: "someone-else" } as never);

      const res = await get(path, cookie);

      expect(res.status).toBe(403);
      expect(findTickets).not.toHaveBeenCalled();
    });

    test("an unknown event returns 404", async () => {
      const { cookie } = await signInAs("user");
      findEvent.mockResolvedValue(null);

      const res = await get(path, cookie);

      expect(res.status).toBe(404);
    });

    test("a visitor without a session gets 401", async () => {
      const res = await get(path);

      expect(res.status).toBe(401);
      expect(findEvent).not.toHaveBeenCalled();
    });
  },
);

describe("GET /events/:id/registrations", () => {
  test("the organizer sees every attendee, first registered first", async () => {
    const { id, cookie } = await signInAs("user");
    findEvent.mockResolvedValue({ organizerId: id } as never);

    const res = await get("/events/evt_1/registrations", cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        ...attendees[0],
        createdAt: "2026-12-01T10:00:00.000Z",
        scannedAt: "2027-01-15T19:45:00.000Z",
      },
      { ...attendees[1], createdAt: "2026-12-02T10:00:00.000Z", scannedAt: null },
    ]);
    expect(findTickets).toHaveBeenCalledWith({
      where: { eventId: "evt_1" },
      orderBy: { createdAt: "asc" },
      select: attendeeSelect,
    });
  });
});

describe("GET /events/:id/registrations/export", () => {
  test("the organizer downloads the attendees as a CSV file", async () => {
    const { id, cookie } = await signInAs("user");
    findEvent.mockResolvedValue({ organizerId: id } as never);

    const res = await get("/events/evt_1/registrations/export", cookie);

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toBe('attachment; filename="inscrits.csv"');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.subarray(3)).split("\r\n")).toEqual([
      '"nom","email","inscrit_le","scanne_le"',
      '"Ada Lovelace","ada@example.com","2026-12-01T10:00:00.000Z","2027-01-15T19:45:00.000Z"',
      '"\'=HYPERLINK(""x""), ""Bob""","bob@example.com","2026-12-02T10:00:00.000Z",""',
      "",
    ]);
  });

  test("an event without attendees exports only the header", async () => {
    const { id, cookie } = await signInAs("user");
    findEvent.mockResolvedValue({ organizerId: id } as never);
    findTickets.mockResolvedValue([]);

    const res = await get("/events/evt_1/registrations/export", cookie);

    expect(await res.text()).toBe('"nom","email","inscrit_le","scanne_le"\r\n');
  });
});
