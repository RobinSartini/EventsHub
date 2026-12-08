import { env } from "@EventsHub/env/server";
import nodemailer from "nodemailer";

import type { MailMessage } from "@/types/registrations";

const transport = nodemailer.createTransport(env.SMTP_URL);

export async function sendMail(message: MailMessage) {
  await transport.sendMail({ from: env.MAIL_FROM, ...message });
}
