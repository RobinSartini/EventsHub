import prisma from "@EventsHub/db";

import { sendEventReminder } from "@/mail/event-reminder";
import { reminderSelect } from "@/services/selects";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function sendDueReminders(now = new Date()) {
  const tickets = await prisma.ticket.findMany({
    where: {
      reminderSentAt: null,
      user: { status: "active", reminderDayBefore: true },
      event: {
        status: "published",
        startDate: { gt: now, lte: new Date(now.getTime() + DAY_MS) },
      },
    },
    select: reminderSelect,
  });

  for (const ticket of tickets) {
    const claimed = await prisma.ticket.updateMany({
      where: { id: ticket.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (claimed.count === 0) {
      continue;
    }
    await sendEventReminder(ticket).catch(async (error: unknown) => {
      console.error(`Event reminder for ticket ${ticket.id} failed:`, error);
      await prisma.ticket.updateMany({
        where: { id: ticket.id, reminderSentAt: now },
        data: { reminderSentAt: null },
      });
    });
  }
}
