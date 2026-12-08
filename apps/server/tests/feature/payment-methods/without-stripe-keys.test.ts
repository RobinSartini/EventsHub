import prisma from "@EventsHub/db";
import { describe, expect, test, vi } from "vitest";

import { get, post, signInAs } from "@tests/helpers";

vi.mock("@EventsHub/env/server", async (importOriginal) => {
  const { env } = await importOriginal<typeof import("@EventsHub/env/server")>();
  return { env: { ...env, STRIPE_SECRET_KEY: undefined, STRIPE_PUBLISHABLE_KEY: undefined } };
});

describe("payment methods without Stripe keys", () => {
  test("listing still works for a user without a Stripe customer", async () => {
    const { cookie } = await signInAs("user");
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ stripeCustomerId: null } as never);

    const res = await get("/me/payment-methods", cookie);

    expect(res.status).toBe(200);
  });

  test("adding a card returns 502", async () => {
    const { cookie } = await signInAs("user");

    const res = await post("/me/payment-methods/setup", undefined, cookie);

    expect(res.status).toBe(502);
  });
});
