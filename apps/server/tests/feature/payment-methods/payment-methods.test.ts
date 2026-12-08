import prisma from "@EventsHub/db";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { STRIPE_API_VERSION } from "@/lib/stripe";

import { del, get, json, post, signInAs } from "@tests/helpers";

const findUser = vi.mocked(prisma.user.findUnique);
const updateUser = vi.mocked(prisma.user.update);

const visa = {
  id: "pm_visa",
  card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2029 },
};

function stubStripe(reply: (url: string, init: RequestInit) => Response) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => reply(url, init));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const ok = (body: unknown) => Response.json(body);

function customer(stripeCustomerId: string | null) {
  findUser.mockResolvedValue({ stripeCustomerId } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /me/payment-methods", () => {
  test("a user without a Stripe customer has no cards and Stripe is not called", async () => {
    const { cookie } = await signInAs("user");
    customer(null);
    const fetchMock = stubStripe(() => ok({}));

    const res = await get("/me/payment-methods", cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("a user gets only the brand, last 4 digits and expiry of their cards", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    const fetchMock = stubStripe(() =>
      ok({ data: [{ ...visa, billing_details: { name: "Ada" } }] }),
    );

    const res = await get("/me/payment-methods", cookie);

    expect(await json(res)).toEqual([
      { id: "pm_visa", brand: "visa", last4: "4242", expMonth: 12, expYear: 2029 },
    ]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(
      "https://api.stripe.com/v1/customers/cus_1/payment_methods?type=card&limit=100",
    );
    expect(init.headers).toMatchObject({
      Authorization: "Bearer sk_test_vitest",
      "Stripe-Version": STRIPE_API_VERSION,
    });
  });

  test("Stripe being down returns 502", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    stubStripe(() => new Response(null, { status: 500 }));

    const res = await get("/me/payment-methods", cookie);

    expect(res.status).toBe(502);
  });

  test("a visitor must be signed in", async () => {
    const res = await get("/me/payment-methods");

    expect(res.status).toBe(401);
  });
});

describe("POST /me/payment-methods/setup", () => {
  test("the first setup creates the Stripe customer once and saves it", async () => {
    const { id, cookie } = await signInAs("user");
    customer(null);
    const fetchMock = stubStripe((url) =>
      ok(
        url.endsWith("/customers")
          ? { id: "cus_new" }
          : url.endsWith("/ephemeral_keys")
            ? { secret: "ek_secret" }
            : { client_secret: "seti_secret" },
      ),
    );

    const res = await post("/me/payment-methods/setup", undefined, cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toEqual({
      publishableKey: "pk_test_vitest",
      customerId: "cus_new",
      customerEphemeralKeySecret: "ek_secret",
      setupIntentClientSecret: "seti_secret",
    });
    const [, init] = fetchMock.mock.calls.find(([url]) => url.endsWith("/customers"))!;
    expect(init.body).toBe(`metadata%5BuserId%5D=${id}`);
    expect(init.headers).toMatchObject({ "Idempotency-Key": `customer-${id}` });
    expect(updateUser).toHaveBeenCalledWith({
      where: { id },
      data: { stripeCustomerId: "cus_new" },
    });
  });

  test("an existing customer is reused and the setup intent only allows cards", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    const fetchMock = stubStripe((url) =>
      ok(url.endsWith("/ephemeral_keys") ? { secret: "ek" } : { client_secret: "seti" }),
    );

    await post("/me/payment-methods/setup", undefined, cookie);

    expect(fetchMock.mock.calls.map(([url]) => url)).not.toContain(
      "https://api.stripe.com/v1/customers",
    );
    const [, init] = fetchMock.mock.calls.find(([url]) => url.endsWith("/setup_intents"))!;
    expect(init.body).toBe("customer=cus_1&payment_method_types%5B%5D=card");
    expect(updateUser).not.toHaveBeenCalled();
  });

  test.each([
    ["deleted in Stripe", () => ok({ id: "cus_gone", deleted: true })],
    ["unknown to Stripe", () => new Response(null, { status: 404 })],
  ])("a customer %s is replaced by a new one", async (_, gone) => {
    const { id, cookie } = await signInAs("user");
    customer("cus_gone");
    const fetchMock = stubStripe((url) =>
      url.endsWith("/customers/cus_gone")
        ? gone()
        : ok(
            url.endsWith("/customers")
              ? { id: "cus_new" }
              : url.endsWith("/ephemeral_keys")
                ? { secret: "ek" }
                : { client_secret: "seti" },
          ),
    );

    const res = await post("/me/payment-methods/setup", undefined, cookie);

    expect(res.status).toBe(200);
    expect(await json(res)).toMatchObject({ customerId: "cus_new" });
    const [, init] = fetchMock.mock.calls.find(([url]) => url.endsWith("/customers"))!;
    expect(init.headers).toMatchObject({ "Idempotency-Key": `customer-${id}-cus_gone` });
    expect(updateUser).toHaveBeenCalledWith({
      where: { id },
      data: { stripeCustomerId: "cus_new" },
    });
  });

  test("a Stripe error is logged with its status and code before the 502", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    stubStripe(() => Response.json({ error: { code: "rate_limit" } }, { status: 429 }));

    const res = await post("/me/payment-methods/setup", undefined, cookie);

    expect(res.status).toBe(502);
    expect(log).toHaveBeenCalledWith("Stripe GET /customers/cus_1 failed:", 429, "rate_limit");
    log.mockRestore();
  });

  test("Stripe being down returns 502", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    stubStripe(() => {
      throw new TypeError("fetch failed");
    });

    const res = await post("/me/payment-methods/setup", undefined, cookie);

    expect(res.status).toBe(502);
  });
});

describe("DELETE /me/payment-methods/:id", () => {
  test("a user detaches one of their own cards", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    const fetchMock = stubStripe(() => ok({ customer: "cus_1" }));

    const res = await del("/me/payment-methods/pm_visa", cookie);

    expect(res.status).toBe(204);
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toBe("https://api.stripe.com/v1/payment_methods/pm_visa/detach");
    expect(init.method).toBe("POST");
  });

  test("the card of another customer is not detached and returns 404", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    const fetchMock = stubStripe(() => ok({ customer: "cus_other" }));

    const res = await del("/me/payment-methods/pm_other", cookie);

    expect(res.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("an unknown card returns 404", async () => {
    const { cookie } = await signInAs("user");
    customer("cus_1");
    stubStripe(() => new Response(null, { status: 404 }));

    const res = await del("/me/payment-methods/pm_unknown", cookie);

    expect(res.status).toBe(404);
  });

  test("a user without a Stripe customer gets 404 without calling Stripe", async () => {
    const { cookie } = await signInAs("user");
    customer(null);
    const fetchMock = stubStripe(() => ok({}));

    const res = await del("/me/payment-methods/pm_visa", cookie);

    expect(res.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
