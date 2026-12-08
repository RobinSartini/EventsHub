import QRCode from "qrcode";

import { eventSelect } from "@/routes/events/event-select";
import { qrToken } from "@/routes/tickets/qr-token";

export const ticketSelect = {
  id: true,
  eventId: true,
  userId: true,
  createdAt: true,
  scannedAt: true,
  user: { select: { name: true } },
  event: { select: eventSelect },
} as const;

export async function withQrCode<T extends { id: string; user: { name: string } }>({
  user,
  ...ticket
}: T) {
  const svg = await QRCode.toString(qrToken(ticket.id), { type: "svg", margin: 1 });
  return {
    ...ticket,
    holderName: user.name,
    qrCode: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  };
}
