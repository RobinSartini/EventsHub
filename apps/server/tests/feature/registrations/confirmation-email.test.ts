import prisma from "@EventsHub/db";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { sendRegistrationConfirmation } from "@/mail/registration-confirmation";
import { sendMail } from "@/mail/transport";

vi.mock("@/mail/transport", () => ({ sendMail: vi.fn() }));

const findUser = vi.mocked(prisma.user.findUnique);
const send = vi.mocked(sendMail);

const registration = {
  id: "reg_1",
  userId: "user_1",
  event: {
    name: "Nuit Fluo",
    startDate: new Date("2027-01-15T20:00:00Z"),
    location: "Le Cargo",
    city: "Valence",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  findUser.mockResolvedValue({ name: "Ada", email: "ada@example.com" } as never);
});

describe("registration confirmation email", () => {
  test("is sent to the registered user with the event and ticket number", async () => {
    await sendRegistrationConfirmation(registration);

    expect(findUser).toHaveBeenCalledWith({
      where: { id: "user_1" },
      select: { name: true, email: true },
    });
    const message = send.mock.calls[0]![0];
    expect(message.to).toBe("ada@example.com");
    expect(message.subject).toBe("Inscription confirmée : Nuit Fluo");
    expect(message.text).toContain("Bonjour Ada,");
    expect(message.text).toContain("vendredi 15 janvier 2027 à 21:00");
    expect(message.text).toContain("Le Cargo, Valence");
    expect(message.text).toContain("reg_1");
  });

  test("is skipped if the user no longer exists", async () => {
    findUser.mockResolvedValue(null);

    await sendRegistrationConfirmation(registration);

    expect(send).not.toHaveBeenCalled();
  });
});
