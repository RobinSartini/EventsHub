import { describe, expect, test } from "vitest";

import { isValidQrToken, qrToken } from "@/routes/tickets/qr-token";

describe("qrToken", () => {
  test("the QR code carries the ticket id and a signature only the server can produce", () => {
    const token = qrToken("tkt_1");

    expect(token).toMatch(/^tkt_1\.[\w-]{43}$/);
    expect(isValidQrToken("tkt_1", token)).toBe(true);
  });

  test("the bare id, a truncated code or a code of another ticket are refused", () => {
    expect(isValidQrToken("tkt_1", "tkt_1")).toBe(false);
    expect(isValidQrToken("tkt_1", qrToken("tkt_1").slice(0, -1))).toBe(false);
    expect(isValidQrToken("tkt_1", qrToken("tkt_2"))).toBe(false);
  });
});
