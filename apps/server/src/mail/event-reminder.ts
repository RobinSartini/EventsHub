import type { ReminderTicket } from "@/types/reminders";

import { formatEventDate } from "@/lib/event-date";
import { sendMail } from "@/mail/transport";

export async function sendEventReminder({ id, user, event }: ReminderTicket) {
  await sendMail({
    to: user.email,
    subject: `Rappel : ${event.name}`,
    text: [
      `Bonjour ${user.name},`,
      "",
      `Petit rappel : « ${event.name} » approche.`,
      `Quand : ${formatEventDate(event.startDate)}`,
      `Où : ${event.location}, ${event.city}`,
      `Numéro de billet : ${id}`,
      "",
      "À bientôt sur EventsHub",
    ].join("\n"),
  });
}
