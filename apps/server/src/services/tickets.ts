import prisma from "@EventsHub/db";
import QRCode from "qrcode";

import type { TicketWithHolder } from "@/types/tickets";

import { badRequest, conflict, forbidden, notFound } from "@/errors";
import { isValidQrToken, qrToken } from "@/lib/qr-token";
import { ticketPdf } from "@/lib/ticket-pdf";
import { ticketSelect } from "@/services/selects";

async function findOwn(id: string, userId: string) {
  const ticket = await prisma.ticket.findUnique({ where: { id }, select: ticketSelect });
  if (!ticket) {
    throw notFound("Ticket");
  }
  if (ticket.userId !== userId) {
    throw forbidden();
  }
  return ticket;
}

async function withQrCode<T extends TicketWithHolder>({ user, ...ticket }: T) {
  const svg = await QRCode.toString(qrToken(ticket.id), { type: "svg", margin: 1 });
  return {
    ...ticket,
    holderName: user.name,
    qrCode: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
  };
}

export async function show(id: string, userId: string) {
  return withQrCode(await findOwn(id, userId));
}

export async function pdf(id: string, userId: string) {
  return new Uint8Array(await ticketPdf(await findOwn(id, userId)));
}

export async function scan(id: string, organizerId: string, code: string) {
  if (!isValidQrToken(id, code)) {
    throw badRequest("Invalid ticket code");
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    select: { event: { select: { organizerId: true, status: true } } },
  });
  if (!ticket) {
    throw notFound("Ticket");
  }
  if (ticket.event.organizerId !== organizerId) {
    throw forbidden();
  }
  if (ticket.event.status === "cancelled") {
    throw conflict("Event is cancelled");
  }

  const { count } = await prisma.ticket.updateMany({
    where: { id, scannedAt: null },
    data: { scannedAt: new Date() },
  });
  if (count === 0) {
    throw conflict("Ticket already scanned");
  }
  return withQrCode(await prisma.ticket.findUniqueOrThrow({ where: { id }, select: ticketSelect }));
}
