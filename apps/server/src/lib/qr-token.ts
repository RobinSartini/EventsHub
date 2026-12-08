import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@EventsHub/env/server";

export function qrToken(ticketId: string) {
  const signature = createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`ticket:${ticketId}`)
    .digest("base64url");
  return `${ticketId}.${signature}`;
}

export function isValidQrToken(ticketId: string, code: string) {
  const expected = Buffer.from(qrToken(ticketId));
  const given = Buffer.from(code);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
