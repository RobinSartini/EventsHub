import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { sendEventReminder } from "@/mail/event-reminder";
import { sendMail } from "@/mail/transport";
import { sendDueReminders } from "@/services/reminders";

vi.mock("@/mail/transport", () => ({ sendMail: vi.fn() }));

const findTickets = vi.mocked(prisma.ticket.findMany);
const claim = vi.mocked(prisma.ticket.updateMany);
const send = vi.mocked(sendMail);

const now = new Date("2027-01-14T20:00:00Z");

const ticket = (id: string) => ({
  id,
  userId: `user_${id}`,
  eventId: "evt_1",
  user: { name: "Ada", email: `${id}@example.com` },
  event: {
    name: "Nuit Fluo",
    startDate: new Date("2027-01-15T20:00:00Z"),
    location: "Le Cargo",
    city: "Valence",
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  findTickets.mockResolvedValue([ticket("t1"), ticket("t2")] as never);
  claim.mockResolvedValue({ count: 1 });
  send.mockResolvedValue(undefined);
});

describe("event reminders", () => {
  test("only look for unsent tickets of active opted-in users for published events in the next 24 hours", async () => {
    await sendDueReminders(now);

    expect(findTickets).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          reminderSentAt: null,
          user: { status: "active", reminderDayBefore: true },
          event: {
            status: "published",
            startDate: { gt: now, lte: new Date("2027-01-15T20:00:00Z") },
          },
        },
      }),
    );
  });

  test("claim all of a user's tickets for the event before sending, so one reminder goes out per event", async () => {
    await sendDueReminders(now);

    expect(claim).toHaveBeenCalledWith({
      where: { userId: "user_t1", eventId: "evt_1", reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    expect(send).toHaveBeenCalledTimes(2);
  });

  test("skip a ticket another run already claimed", async () => {
    claim.mockResolvedValueOnce({ count: 0 });

    await sendDueReminders(now);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].to).toBe("t2@example.com");
  });

  test("log a failed email, release its ticket for the next run and keep sending the others", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    send.mockRejectedValueOnce(new Error("SMTP down"));

    await sendDueReminders(now);

    expect(send).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith("Event reminder for ticket t1 failed:", expect.any(Error));
    expect(claim).toHaveBeenCalledWith({
      where: { userId: "user_t1", eventId: "evt_1", reminderSentAt: now },
      data: { reminderSentAt: null },
    });
    log.mockRestore();
  });

  test("the email gives the event, its date in French time and the ticket number", async () => {
    await sendEventReminder(ticket("t1"));

    const message = send.mock.calls[0]![0];
    expect(message.to).toBe("t1@example.com");
    expect(message.subject).toBe("Rappel : Nuit Fluo");
    expect(message.text).toContain("Bonjour Ada,");
    expect(message.text).toContain("vendredi 15 janvier 2027 à 21:00");
    expect(message.text).toContain("Le Cargo, Valence");
    expect(message.text).toContain("t1");
  });
});
