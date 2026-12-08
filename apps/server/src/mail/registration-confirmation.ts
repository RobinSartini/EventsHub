import prisma from "@EventsHub/db";

import type { ConfirmedRegistration } from "@/types/registrations";

import { formatEventDate } from "@/lib/event-date";
import { sendMail } from "@/mail/transport";

export async function sendRegistrationConfirmation({ id, userId, event }: ConfirmedRegistration) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true },
  });
  if (!user) {
    return;
  }

  await sendMail({
    to: user.email,
    subject: `Inscription confirmée : ${event.name}`,
    text: [
      `Bonjour ${user.name},`,
      "",
      `Votre inscription à « ${event.name} » est confirmée.`,
      `Quand : ${formatEventDate(event.startDate)}`,
      `Où : ${event.location}, ${event.city}`,
      `Numéro de billet : ${id}`,
      "",
      "À bientôt sur EventsHub",
    ].join("\n"),
  });
}
