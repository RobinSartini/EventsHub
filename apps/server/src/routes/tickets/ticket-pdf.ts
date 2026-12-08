import { PDFDocument, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";

import { formatEventDate } from "@/lib/event-date";
import { qrToken } from "@/routes/tickets/qr-token";

const TITLE_MAX_LENGTH = 75;

type PrintableTicket = {
  id: string;
  user: { name: string };
  event: { name: string; startDate: Date; location: string; city: string };
};

export async function ticketPdf({ id, user, event }: PrintableTicket) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([420, 595]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const printable = new Set(font.getCharacterSet());
  const safe = (text: string) =>
    Array.from(text, (char) => (printable.has(char.codePointAt(0)!) ? char : "?")).join("");

  page.drawText("Billet EventsHub", { x: 40, y: 545, size: 12, font });
  const title =
    event.name.length > TITLE_MAX_LENGTH
      ? `${event.name.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}…`
      : event.name;
  page.drawText(safe(title), {
    x: 40,
    y: 510,
    size: 20,
    font: bold,
    maxWidth: 340,
    lineHeight: 24,
  });
  const lines = [
    `Quand : ${formatEventDate(event.startDate)}`,
    `Où : ${event.location}, ${event.city}`,
    `Titulaire : ${user.name}`,
    `Billet n° ${id}`,
  ];
  lines.forEach((line, index) => {
    page.drawText(safe(line), { x: 40, y: 440 - index * 20, size: 11, font, maxWidth: 340 });
  });

  const qr = await pdf.embedPng(await QRCode.toBuffer(qrToken(id), { width: 240, margin: 1 }));
  page.drawImage(qr, { x: 90, y: 80, width: 240, height: 240 });
  return pdf.save();
}
