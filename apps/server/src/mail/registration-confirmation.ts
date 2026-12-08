import prisma from "@EventsHub/db";

import { sendMail } from "@/mail/transport";

type ConfirmedRegistration = {
  id: string;
  userId: string;
  event: { name: string; startDate: Date; location: string; city: string };
};

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});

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
      `Quand : ${dateFormat.format(event.startDate)}`,
      `Où : ${event.location}, ${event.city}`,
      `Numéro de billet : ${id}`,
      "",
      "À bientôt sur EventsHub",
    ].join("\n"),
  });
}
