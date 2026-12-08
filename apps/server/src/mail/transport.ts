import { env } from "@EventsHub/env/server";
import nodemailer from "nodemailer";

const transport = nodemailer.createTransport(env.SMTP_URL);

export async function sendMail(message: { to: string; subject: string; text: string }) {
  await transport.sendMail({ from: env.MAIL_FROM, ...message });
}
